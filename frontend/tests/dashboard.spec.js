import {test,expect} from '@playwright/test'
test.use({channel:'chrome'})
test('workspace and board',async({page})=>{
  let status='todo'
  let changes={}
  const profile={first_name:'James',id:'user'}
  let deleted=false
  let members=[]
  const alerts=['assigned','comment'].map((kind,id)=>({kind,id:id+1,read:false,
    project:'Demo',title:'Sample task',created_at:new Date()}))
  await page.route('**/api/**',route=>{
    const url=route.request().url().split('/api/')[1]
    if(route.request().method()==='PATCH' && url.includes('tasks/')){
      changes={...changes,...route.request().postDataJSON()}
      status=changes.status||status
    }
    if(url==='auth/profile/' && route.request().method()==='PATCH'){
      profile.first_name='Sample'
      return route.fulfill({json:profile})
    }
    if(url==='notifications/'){
      if(route.request().method()==='PATCH'){
        const body=route.request().postDataJSON()
        for(const item of alerts) if(body.all||item.id===body.id) item.read=true
        return route.fulfill({status:204})
      }
      return route.fulfill({json:{unread:alerts.filter(a=>!a.read).length,items:alerts}})
    }
    if(url==='projects/p/members/'){
      members=[{id:'demo',name:'Demo Member'}]
      return route.fulfill({json:{id:'demo'}})
    }
    if(url==='projects/p/members/demo/'){
      members=[]
      return route.fulfill({status:204})
    }
    if(route.request().method()==='DELETE'){
      deleted=true
      return route.fulfill({status:204})
    }
    if(url.endsWith('/comments/')) return route.fulfill({json:route.request().method()==='GET'?[]:{id:1,body:route.request().postDataJSON().body,author_name:'James',created_at:new Date()}})
    const responses={
      'auth/login/':{access:'mock',refresh:'mock'},
      'auth/profile/':profile,
      'analytics/dashboard/':{total_projects:1,total_tasks:1,pending_tasks:1,completed_tasks:0,overdue_tasks:0,completion_rate_percent:0,by_status:{todo:1,in_progress:0,review:0,done:0}},
      'projects/':[{id:'p',owner:'user',name:'TaskFlow Pro Development',members:members.map(m=>m.id),team:[{id:'user',name:'James'},...members]}],
      'projects/p/tasks/':deleted?[]:[{id:'t',project:'p',title:'Build React Dashboard',priority:'high',due_date:'2020-01-02',status,...changes}],
      'auth/logout/':{},'projects/p/tasks/t/':{}
    }
    return route.fulfill({json:responses[url]})
  })
  await page.goto('http://127.0.0.1:5173/')
  await page.locator('[name=email]').fill('mock@example.org')
  await page.locator('[name=password]').fill('mock')
  await page.getByText('View dashboard',{exact:false}).click()
  await expect(page.getByText('Welcome back, James')).toBeVisible()
  await page.getByLabel('Notifications, 2 unread').click()
  await expect(page.getByText('New comment · Sample task')).toBeVisible()
  await page.getByText('Mark as read',{exact:true}).first().click()
  await expect(page.getByText(/1 unread ·/)).toBeVisible()
  await page.getByText('Mark all as read').click()
  await expect(page.getByText(/0 unread ·/)).toBeVisible()
  await page.getByLabel('Close notifications').click()
  await page.getByLabel('Toggle theme').click()
  await page.getByRole('button',{name:'Analytics'}).click()
  await page.getByLabel('Report project').selectOption('p')
  await page.locator('.metric-bar').filter({hasText:'Overdue'}).click()
  await expect(page.locator('.report-row')).toHaveCount(1)
  const download=page.waitForEvent('download')
  await page.getByText('Export CSV',{exact:false}).click()
  expect((await download).suggestedFilename()).toMatch(/TaskFlow-.*csv/)
  await page.getByText('Clear filter',{exact:true}).click()
  await page.getByRole('button',{name:'Overview'}).click()
  await page.getByLabel('Search projects').fill('unknown')
  await expect(page.getByText('No matching projects.')).toBeVisible()
  await page.getByLabel('Search projects').fill('taskFLOW')
  await page.locator('.cards button').click()
  await page.getByLabel('Search tasks').fill('REACT')
  await page.getByLabel('Priority').selectOption('high')
  await page.getByLabel('Deadline (UTC)').selectOption('late')
  await page.getByLabel('Exact due date').fill('2020-01-02')
  await page.getByLabel('Assignee').selectOption('none')
  await expect(page.locator('.board article')).toHaveCount(1)
  await page.getByLabel('Assignee').selectOption('user')
  await expect(page.locator('.board article')).toHaveCount(0)
  await page.getByText('Clear filters').click()
  await page.getByText('Build React Dashboard').dragTo(page.locator('.board > div').nth(1))
  await expect(page.getByLabel('Status of Build React Dashboard')).toHaveValue('in_progress')
  await page.setViewportSize({width:375,height:812})
  await page.getByLabel('Status of Build React Dashboard').selectOption('done')
  await expect(page.locator('.board > div').last()).toContainText('Build React Dashboard')
  await page.getByLabel('Deadline (UTC)').selectOption('late')
  await expect(page.locator('.board article')).toHaveCount(0)
  await page.getByText('Clear filters').click()
  await page.getByText('Details & comments').click()
  await page.getByLabel('Comment',{exact:true}).fill('Looks good')
  await page.getByText('Save changes').click()
  await expect(page.getByRole('alert')).toContainText('Post your comment')
  await page.getByRole('button',{name:'Post comment'}).click()
  await expect(page.getByText('Looks good')).toBeVisible()
  await page.getByRole('dialog').getByLabel('Assignee').selectOption('user')
  await page.getByLabel('Title',{exact:true}).fill('Edited task')
  await page.getByText('Save changes').click()
  await expect(page.locator('.board article')).toContainText('Edited task')
  await expect(page.locator('.board article')).toContainText('James')
  await page.getByText('Details & comments').click()
  page.once('dialog',dialog=>dialog.accept())
  await page.getByText('Delete task').click()
  await expect(page.locator('.board article')).toHaveCount(0)
  await page.getByRole('button',{name:'Team',exact:true}).click()
  await page.getByLabel('Member email').fill('demo@example.org')
  page.once('dialog',dialog=>dialog.accept())
  await page.getByText('Add member',{exact:true}).click()
  await expect(page.getByText('Demo Member')).toBeVisible()
  page.once('dialog',dialog=>dialog.accept())
  await page.getByRole('button',{name:'Remove'}).click()
  await expect(page.getByText('Demo Member')).toHaveCount(0)
  await page.getByRole('button',{name:'Profile',exact:true}).click()
  await page.getByLabel('First name').fill('Sample')
  await page.getByText('Save profile').click()
  await expect(page.getByText('Profile saved.')).toBeVisible()
  for(const name of ['Analytics','Profile','Team','Kanban','Projects','Overview']){
    await page.getByRole('button',{name,exact:true}).click()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  }
  await page.getByLabel('Sign out').click()
  await expect(page.locator('[name=email]')).toBeVisible()
})
