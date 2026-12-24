export const lessons={
  electives:['Understanding electives','Fill two course slots and one general slot','90 sec'],
  breaks:['Breaks and time rules','Reserve lunch and move a class','30 sec'],
  sections:['Managing sections','Inspect meetings, pin and exclude','45 sec'],
  preferences:['Schedule preferences','Rank and compare your options','30 sec'],
  export:['Exporting schedules','Design a sample PNG','20 sec'],
  start:['Full walkthrough','Subjects, electives, breaks, ranking and PNG export','1 min'],
  conflicts:['Understanding conflicts','Repair an impossible week','30 sec'],
  preliminary:['Preliminary schedules','Resolve missing requirements','30 sec'],
  rules:['Advanced scheduling rules','Test the one-hour reset','30 sec'],
  plans:['Managing semester plans','Duplicate, rename and restore a plan','30 sec'],
  offerings:['Updating offerings','Check freshness and practice a CSV import','30 sec']
}
export type Lesson=keyof typeof lessons
export const tracks={
  start:['add','search','types','calendar','inspect','breaks','rule','lunch','rank','results','png','preview'],
  electives:['slots','pool','paste','priority','general','assign'],
  breaks:['breaks','rule','lunch'],
  sections:['calendar','inspect','pin','exclude'],
  preferences:['rank','results'],
  export:['png','preview'],
  conflicts:['blocked','lunch'],
  preliminary:['missing','general','assign'],
  rules:['reset','strict'],
  plans:['duplicate','rename','restore'],
  offerings:['age','import']
} as const
export type Step=typeof tracks[Lesson][number]
export const script:Record<Step,[string,string]>={
  add:['Start with your subjects','Open Add subject. Use the codes under My Credited Subjects for your upcoming semester.'],
  search:['Find a required class','Search by code or title, then select the suggested result. We’ll add four more classes so you can explore a full week.'],
  types:['Which codes do you have?','Required means a specific class. For electives, enter how many you need and list the subjects that qualify. Course options depend on your program. General options can be open across programs.'],
  slots:['Set your totals','Try two course electives and one general elective. Enter the number required for this semester, then save each count.'],
  pool:['Waiting for announcements?','A required class for another program may count as your elective. Check your department’s list. Until then, empty slots give you a preliminary schedule.'],
  paste:['Build a pool of five','Choose Paste codes, add the examples, then apply changes. These examples illustrate the process. Only your department can confirm eligibility.'],
  priority:['Which would you like most?','Mark a candidate Priority. SchedNU tries to fit it after meeting requirements. Preferred affects ranking. Must take and pinned sections are strict and may leave no matches.'],
  general:['One general elective','Add three eligible options to the general pool. You only need one. Each subject can fill just one slot.'],
  assign:['See what fits','Two distinct subjects fill the course slots. The remaining candidates are alternatives. Try Change elective to compare a replacement.'],
  calendar:['Meet your week','Select a colored class to see its meetings. Each color represents one subject. A third consecutive class needs a single break of at least 60 minutes.'],
  inspect:['Check the section','Review the times and rooms for each meeting. Pin requires a section. Exclude keeps it out of your results.'],
  pin:['Keep a section','Pin the highlighted section. Every match must now include it.'],
  exclude:['Try another section','Unpin it, then exclude that section. Check which alternative takes its place.'],
  breaks:['Make room for lunch','Open Breaks and add a time rule. The one-hour reset can fall at different times. A fixed break keeps noon free every weekday.'],
  rule:['Reserve noon to 1 pm','Use the suggested weekday lunch and press Apply. A flexible break could place an hour anywhere in a wider window, like 11 am to 2 pm.'],
  lunch:['Lunch is reserved','Check the new section and lunch blocks. On desktop, you can also drag across empty calendar time to create a break.'],
  rank:['What suits your week?','Choose a ranking. Preferences change the order. Fixed breaks rule out classes. Live generation updates as you edit. Switch it off to use Generate schedules manually.'],
  results:['Compare your matches','Hover or focus to preview. Select a different schedule to apply it. Complete covers all requirements. Preliminary means some are unresolved.'],
  png:['Take your week with you','Select PNG above the calendar to customize an image.'],
  preview:['Make it yours','Try a template, title or orientation. Downloading is optional. Sample images always carry a tutorial label.'],
  blocked:['Why is there no match?','A fixed break covers every class. Remove the all-day restriction while keeping lunch to get matches again.'],
  missing:['Spot a missing requirement','The general elective is unresolved. Leave it pending if the department hasn’t published its options. When ready, open Manage options.'],
  reset:['Two short gaps don’t add up','Three classes need one uninterrupted reset between them. Try increasing the second gap from 30 to 60 minutes.'],
  strict:['Keep the standard rule','A longer reset or a lower consecutive limit is stricter. Experimental gaps below an hour can produce NOT ENROLLABLE schedules. Restore the standard settings.'],
  duplicate:['Keep the original','Open My plans and duplicate the sample semester before trying a different plan.'],
  rename:['Name your copy','Enter a distinct name so you can recognize it later.'],
  restore:['Return to the original','In Previous plans, select the original semester. This practice copy exists only for this tour.'],
  age:['How fresh are the offerings?','Check the update time beside the plan name. Recheck availability before enrollment, especially after 24 hours. A personal CSV overrides shared offerings in this browser.'],
  import:['Practice a local import','Validate a small sample CSV. In your workspace, choose Import CSV to select your file. Return to default offerings removes the personal override.']
}

const prefix='schednu:guide:'
export function flag(key:string,value?:boolean){
  try{
    const storage=key==='session'?sessionStorage:localStorage
    if(value!==undefined)storage.setItem(prefix+key,value?'1':'0')
    return storage.getItem(prefix+key)==='1'
  }catch{return false}
}
export function welcome(){
  return !flag('session')&&!flag('disabled')
}
