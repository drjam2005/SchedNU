"""Read one semester of myAdNU offerings without retaining a copy."""
import csv
from dataclasses import dataclass, field
from decimal import Decimal
import re
from typing import TextIO

HEADERS = ['SUBJECT CODE', 'SUBJECT', 'UNITS', 'SECTION', 'DAY - TIME',
           'ROOM', 'INSTRUCTOR', 'OPEN SLOTS']
DAY_CODES = {
    'MON': 'M', 'TUE': 'T', 'WED': 'W', 'THU': 'R', 'FRI': 'F',
    'SAT': 'S', 'SUN': 'U', 'MW': 'MW', 'TTH': 'TR', 'FSA': 'FS',
    'SASU': 'SU', 'THF': 'RF', 'MT': 'MT', 'M-TH': 'MTWR', 'M-F': 'MTWRF',
}


@dataclass(frozen=True)
class Meeting:
    day: str | None
    start: int | None
    end: int | None
    room: str | None
    instructor: str | None
    source_day: str


@dataclass
class Offering:
    code: str
    title: str
    section: str
    units: Decimal
    bracketed: bool
    slots: int
    meetings: list[Meeting] = field(default_factory=list)


def minutes(value: str) -> int:
    if value == '12:00NN':
        return 720
    match = re.fullmatch(r'(0?[1-9]|1[012]):([0-5][0-9])(AM|PM)', value)
    if not match:
        raise ValueError('Invalid time')
    hour, minute, period = match.groups()
    return (int(hour) % 12 + (12 if period == 'PM' else 0)) * 60 + int(minute)


def parse_meetings(schedule, room, instructor):
    token, _, times = schedule.partition(' ')
    if schedule == '---':
        days = (None,)
    elif token in DAY_CODES and times:
        days = DAY_CODES[token]
    else:
        raise ValueError('Unknown day or missing time field')
    start = end = None
    if times and times != '-':
        start, end = map(minutes, times.split(' - '))
        if end <= start:
            raise ValueError('Invalid interval')
    return [Meeting(day, start, end, room, instructor, token) for day in days]


def read_offerings(stream: TextIO) -> list[Offering]:
    """Group by code and section within one term. Reject inconsistent exports."""
    reader = csv.reader(stream, strict=True)
    if next(reader, None) != HEADERS:
        raise ValueError('Unexpected offerings header')
    groups = {}
    seen = set()
    for row in reader:
        try:
            values = tuple(cell.strip() for cell in row)
            code, title, units, section, schedule, room, teacher, slots = values
            if values in seen:
                raise ValueError('Duplicate offering row')
            seen.add(values)
            if not all((code, title, section)) or not slots.isdecimal():
                raise ValueError('Missing identifier, title or invalid slot count')
            if not re.fullmatch(r'(?:\d+(?:\.\d+)?|\[\d+(?:\.\d+)?\])', units):
                raise ValueError('Invalid units')
            info = (title, Decimal(units.strip('[]')), units.startswith('['), int(slots))
            key = code, section
            if key not in groups:
                groups[key] = Offering(code, title, section, *info[1:])
            item = groups[key]
            if (item.title, item.units, item.bracketed, item.slots) != info:
                raise ValueError('Inconsistent section details')
            item.meetings.extend(parse_meetings(
                schedule, None if room == '---' else room or None,
                None if teacher == '---' else teacher or None))
        except ValueError as error:
            raise ValueError(f'CSV line {reader.line_num}: {error}') from error
    if not groups:
        raise ValueError('No offering rows')
    return list(groups.values())
