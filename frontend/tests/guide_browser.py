"""Optional browser regression check. Run from the repo root with the local Vite dev server running."""
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:5173/"
FIXTURE = ("SUBJECT CODE,SUBJECT,UNITS,SECTION,DAY - TIME,ROOM,INSTRUCTOR,OPEN SLOTS\n"
           "TEST101,Sample,3,ZC11Am,MON 9:00AM - 10:00AM,R1,---,10\nTEST102,Option,3,ZT11Am,TUE 9:00AM - 10:00AM,R2,---,10\n"
           "TEST101,Sample,3,ZT11Am,WED 9:00AM - 10:00AM,R3,---,10\n"
           "TEST103,Open,3,N2Am,FRI 1:00PM - 2:00PM,R4,---,10")


def check(browser, scenario, width=1160):
    p = browser.new_page(viewport={"width":width, "height":740}, reduced_motion="reduce")
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    fixture=FIXTURE if scenario!=keep_section else FIXTURE.splitlines()[0]+"""
THEO,Theology,3,N1,TTH 06:00PM - 07:30PM,R1,---,40
THEO,Theology,3,RR1,MW 06:00PM - 07:30PM,R2,---,40
SOC,Social,3,N2,TTH 04:30PM - 06:00PM,R3,---,40
SOC,Social,3,N3,MW 06:00PM - 07:30PM,R4,---,40"""
    p.route("**/__local-offerings", lambda r: r.fulfill(status=200, body=fixture))
    p.goto(URL)
    if scenario not in (program_filter,keep_section):
        p.get_by_text("I’ll choose my own subjects").click()
    g = p.locator("dialog.guide")
    scenario(p, g, lambda t: g.get_by_text(t, exact=False).first.click())
    p.close()
    assert not errors, errors


def keep_section(p,g,click):
    p.get_by_label('Degree program').select_option('TS')
    p.get_by_text('Continue',exact=True).click()
    for code in ['THEO','SOC']:
        p.locator('.addSubject').click()
        p.locator('dialog.palette .choices button').filter(has_text=code).first.click()
        p.locator('dialog.palette').get_by_text('Done',exact=True).click()
        p.locator('.calendar .block').filter(has_text=code).first.wait_for()
    week=p.locator('.calendar').inner_text()
    assert 'THEO · N1' in week and 'SOC · N3' in week


def program_filter(p,g,click):
    p.get_by_label("Degree program").select_option("ZC")
    p.get_by_role("button",name="Continue",exact=True).click()
    p.get_by_role("button",name="+ Add first subject").click()
    palette=p.locator("dialog.palette")
    assert palette.locator(".choices strong").all_text_contents()==["TEST101","TEST103"]
    search=palette.get_by_label("Subject search",exact=True)
    search.fill("TEST102")
    search.press("Enter")
    assert "No ZC or open section" in palette.inner_text()
    search.fill("TEST101, TEST102, TEST103")
    search.press("Enter")
    assert "No ZC or open section for TEST102" in palette.inner_text()
    palette.get_by_text("Course elective",exact=True).click()
    palette.get_by_text("Save count").click()
    palette.get_by_text("Manage options").click()
    manage=p.locator("dialog.manage")
    manage.get_by_label("Search offerings").fill("TEST102")
    manage.locator(".optionList button").first.click()
    manage.get_by_text("Apply changes").click()
    p.wait_for_function("JSON.parse(localStorage.getItem('schednu:planner:v2:local'))?.plan.entries.length===3")
    p.reload()
    p.locator(".addSubject").wait_for(state="attached")
    assert p.locator(".panelScroll select").first.input_value()=="ZC"
    if p.viewport_size['width']>800:
        p.locator(".calendar .block").first.wait_for()
        blocks=p.locator(".calendar").inner_text()
        assert "TEST101 · ZC11Am" in blocks and "TEST101 · ZT11Am" not in blocks
        assert "TEST102 · ZT11Am" in blocks and "TEST103 · N2Am" in blocks
        p.locator(".addSubject").click()
        search.fill("TEST104")
        palette.get_by_role("button", name="Add TEST104", exact=True).click()
        search.fill("TEST102, TEST105")
        search.press("Enter")
        assert "No ZC or open section for TEST102" in palette.inner_text()
        palette.get_by_role("button", name="Done", exact=True).click()
        p.wait_for_function("""() => {
            const {plan} = JSON.parse(localStorage.getItem('schednu:planner:v2:local'))
            return ['TEST104', 'TEST105'].every(code =>
                plan.entries.some(entry => entry.code === code && entry.kind === 'required'))
        }""")
        p.locator(".panelScroll select").first.select_option("PY")
        p.get_by_text("No PY or open sections for",exact=False).wait_for()
        p.locator(".panelScroll select").first.select_option("")
        p.locator(".choices").wait_for(state="hidden")
        p.locator(".addSubject").click()
        assert "TEST102" in palette.locator(".choices").inner_text()


def quick_tour(p, g, click):
    p.get_by_role('button',name='+ Add first subject').click()
    palette=p.locator('dialog.palette')
    assert not g.count()
    assert 'Search for a class' in palette.inner_text()
    search=palette.get_by_label('Subject search',exact=True)
    search.fill('TEST101')
    palette.locator('.choices button').first.click()
    palette.get_by_text('Course elective',exact=True).click()
    count=palette.get_by_role('spinbutton')
    assert 'How many course electives' in palette.inner_text()
    count.fill('40')
    assert palette.get_by_text('Save count').is_disabled()
    count.fill('3')
    palette.get_by_text('Save count').click()
    palette.get_by_text('Edit count').click()
    palette.get_by_label('Decrease course electives').click()
    palette.get_by_text('Save count').click()
    assert '2 course electives required' in palette.inner_text()
    palette.get_by_text('General elective',exact=True).click()
    assert 'How many general electives' in palette.inner_text()
    count.press('Enter')
    palette.get_by_text('Manage options').click()
    manage=p.locator('dialog.manage')
    manage.get_by_label('Search offerings').fill('TEST102')
    manage.locator('.optionList button').first.click()
    manage.get_by_text('Apply changes').click()
    p.wait_for_function("JSON.parse(localStorage.getItem('schednu:planner:v2:local'))?.plan.entries.length===2")
    p.reload()
    p.locator('.addSubject').wait_for(state='attached')
    assert not g.count()
    plan=p.evaluate("JSON.parse(localStorage.getItem('schednu:planner:v2:local')).plan")
    assert len(plan['slots']['general'])==1 and len(plan['slots']['course'])==2
    assert [e['code'] for e in plan['entries']]==['TEST101','TEST102']


def main_tour(p, g, click):
    p.get_by_label('Help and shortcuts').click()
    click('Advanced tutorials')
    click('Full walkthrough')
    click('Add subject')
    click('Use suggested')
    g.locator('.choices button').first.click()
    click('Show me how')
    g.get_by_label('Increase course electives').click()
    for name in ['Save count','Save count','Manage options','Paste codes','Add listed','Apply changes']: click(name)
    g.locator('select').first.select_option('Priority')
    click('Apply changes')
    click('Add three')
    assert 'Course elective 1' in g.locator('.exampleGrid').inner_text()
    click('Change elective')
    assert 'Course elective 1' in g.locator('.exampleGrid').inner_text()
    click('Continue')
    g.locator('.block').first.wait_for()

    g.locator('.block').first.click()
    click('Done')
    click('Breaks')
    click('Add time rule')
    click('Apply')
    click('Continue')
    click('Early Bird')
    g.locator('.rank').first.click()
    g.locator('.exportButton').click()
    g.get_by_text('Download PNG').wait_for()
    click('Finish tutorial')
    click('Start planning')
    p.locator('dialog.palette').wait_for()
    assert p.evaluate("localStorage.getItem('schednu:guide:electives')==='1'")


def recovery(p, g, click):
    p.locator('.addSubject').click()
    p.locator('dialog.palette .choices button').first.click()
    p.get_by_role('button',name='Done',exact=True).click()
    p.wait_for_function("JSON.parse(localStorage.getItem('schednu:planner:v2:local'))?.plan.entries.length===1")
    def saved():
     return p.evaluate("localStorage.getItem('schednu:planner:v2:local')")
    before=saved()
    p.evaluate("sessionStorage.clear()")
    p.reload()
    p.get_by_label('Help and shortcuts').click()
    click('Advanced tutorials')
    click('Full walkthrough')
    click('Add subject')
    click('Back')
    click('Add subject')
    p.keyboard.press('Escape')
    assert saved()==before
    p.reload()
    p.locator('.addSubject').wait_for(state='attached')
    assert not g.count()
    p.get_by_label('Help and shortcuts').click()
    click('Advanced tutorials')
    click('Full walkthrough')
    for i in range(12): click('Skip step')
    click('Start planning')
    assert saved()==before
    assert not p.evaluate("localStorage.getItem('schednu:guide:start')==='1'")
    print("session, skip, back, saved draft OK")


def lessons(p, g, click):
    def launch(t):
     p.get_by_label("Help and shortcuts").click()
     if t in ['Understanding conflicts','Preliminary schedules','Advanced scheduling','Managing semester','Updating offerings']:click('Advanced tutorials')
     g.locator('.lessonTile').filter(has_text=t).click()
    def done():
     click('Explore more tutorials')
     p.keyboard.press('Escape')
    for title,commands in [
     ('Managing sections',['block','Done','Pin','Unpin','Exclude','Finish']),
     ('Understanding conflicts',['Remove all-day','Continue']),
     ('Preliminary schedules',['Manage options','Add three','Continue']),
     ('Advanced scheduling',['range','Continue','Restore 60','Finish']),
     ('Managing semester',['My plans','Duplicate plan','name','Rename','Sample semester','Finish']),
     ('Updating offerings',['Import CSV','Check sample','Finish'])]:
     print(title)
     launch(title)
     for cmd in commands:
      if cmd=='block':g.locator('.block').first.click()
      elif cmd=='name':g.locator('input').fill('Morning')
      elif cmd=='range':g.locator('input').fill('60')
      else:g.get_by_role('button',name=cmd).first.click()
     done()
    print('OK')


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        check(browser, keep_section)
        check(browser, program_filter)
        check(browser, program_filter, 375)
        check(browser, quick_tour)
        check(browser, quick_tour, 375)
        check(browser, main_tour)
        check(browser, main_tour, 375)
        check(browser, recovery)
        check(browser, lessons)
        browser.close()
        print("Guide browser checks passed")
