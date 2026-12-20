import os
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,base64
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':384,'height':840},is_mobile=True,has_touch=True,timezone_id="Asia/Makassar")
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(2500)
 p.add_init_script("""window.Kampus={readData:()=>localStorage.data||'',saveData:s=>{localStorage.data=s;return true},enabled:()=>!!localStorage.on,permission:()=>{localStorage.on='1'},exact:()=>false,backup:()=>{localStorage.b=localStorage.data},restore:()=>importBackup(btoa(unescape(encodeURIComponent(localStorage.b))))}""")
 p.goto(Path("project/assets/index.html").resolve().as_uri())
 p.add_style_tag(content="*{animation:none!important;transition:none!important}")
 def click(a,root=''):
  p.locator(root+' [data-a="'+a+'"]').first.click()
 def fill(k,v):p.locator('[name="'+k+'"]').fill(v)
 def save():p.locator('dialog [type=submit]').click()
 def check():assert not errors,errors
 def shot(s):
  check()
  p.screenshot(path='build/'+s+'.png')
 def new(a,title):
  click('add');click(a,'dialog');fill('title',title)
 def read():return p.evaluate('JSON.parse(localStorage.data)')
 shot('start')
 v2=dict(name='Ell',version=2,tasks=[dict(title='Tugas awal',id='test2',date='2030-02-17',time='08:00',kind=0,note='',done=False,demo=False,lead=60)],lessons=[],grades=[],reminders=[],notes=[])
 p.evaluate('s=>localStorage.data=JSON.stringify(s)',v2)
 p.reload()
 assert p.evaluate('state.version===3 && state.tasks[0].title==="Tugas awal" && state.settings.progress')
 click('task','.card');click('step','dialog');p.locator('.step input[type=text]').fill('Baca materi');p.locator('[name=smart]').check();save();click('startAlerts','dialog')
 assert read()['tasks'][0]['steps'][0]['name']=='Baca materi'
 assert p.evaluate("upcoming().length")==5
 click('task','.card');click('delete','dialog');save()
 assert not read()['tasks'] and read()['trash']
 click('profile','nav');click('bin');click('recover')
 assert read()['tasks'][0]['smart'] and not read()['trash']
 p.evaluate('localStorage.clear()')
 p.reload()
 
 new('lesson','Basis Data');fill('room','Lab Komputer 2');save();click('startAlerts','dialog')
 new('lesson','Pemrograman Web');fill('room','Ruang B.204');fill('start','10:00');fill('end','11:40');save()
 new('task','Laporan praktikum');fill('note','Normalisasi data');save()
 new('reminder','Bimbingan akademik');save()
 shot('alerts')
 new('note','Rangkuman pertemuan 1');fill('body','A 🚲 & <script>\ntest');fill('course','Basis Data');save()
 click('pin');assert read()['notes'][0]['pin']
 p.locator('#findNote').fill('test');assert 'Rangkuman' in p.inner_text('main')
 for subject,points,sks in [('Algoritma','3,5','2'),('Basis Data','4','3')]:
  new('grade',subject);fill('points',points);fill('sks',sks);save()
 assert '3,80' in p.inner_text('main'),p.inner_text('main')
 shot('grades')
 click('target');save();assert '3,43' in p.inner_text('#answer');click('close','dialog')
 click('weights');fill('n0','75');fill('n1','95');fill('n2','90');save();assert '87,00' in p.inner_text('#answer');click('close','dialog')
 click('home','nav');click('roll');click('mark');p.select_option('[name=status]','Alpa');save();assert 'Sisa 3 absen' in p.inner_text('main')
 click('schedule','nav');click('toggleMonth');click('monthNext');click('today');shot('cal');click('toggleMonth')
 click('home','nav');click('focusPage');click('startFocus');p.evaluate('state.focus.end=Date.now()-1;tick()')
 assert read()['sessions'][0]['minutes']==25
 click('home','nav');click('exam');click('newExam');fill('title','UAS');save();assert read()['reminders'][-1]['exam']
 click('morning');assert read()['settings']['morning']
 click('profile','nav');click('customize');p.locator('[name=dark]').check();save()
 shot('night')
 assert read()['settings']['dark']
 
 click('home','nav');shot('home')
 click('profile','nav');click('download')
 before=read();click('tasks','nav');click('toggle');assert read()['tasks'][0]['done']
 click('profile','nav');click('restore');save();assert read()==before
 p.reload();assert read()==before
 p.evaluate("openEntry(state.tasks[0].id)")
 assert p.locator('[name=title]').input_value()=='Laporan praktikum'
 click('close','dialog')
 click('schedule','nav');click('next');click('prev')
 click('lesson','.card');fill('start','07:30');fill('end','10:30');save()
 assert 'bentrok' in p.inner_text('main')
 for w in [320,412]:
  p.set_viewport_size({'width':w,'height':740})
  for a in ['home','schedule','tasks','profile','notes','grades','alerts','bin','versions','roll','focusPage','exams']:
   p.evaluate('a=>{view=a;render()}',a)
   assert p.evaluate('document.body.scrollWidth<=innerWidth'),(a,w)
 old={k:before[k] for k in ('tasks','lessons','name')}
 for o in old['tasks']+old['lessons']:o.pop('lead')
 def restore(o):p.evaluate("s=>importBackup(s)",base64.b64encode(json.dumps(o).encode()).decode())
 restore(old);save()
 assert read()['lessons'][0]['lead']==-1 and read()['notes']==[]
 restore({'name':'broken'})
 assert not p.locator('dialog').is_visible()
 assert read()['tasks'][0]['title']=='Laporan praktikum'
 check()
 print("OK - UI, deadlines, overlap, pin/search, weighted grades, persistence, import/export, legacy, invalid file, screen widths")
 b.close()
