"""Runs the whole app in a phone-sized browser with a stand-in for the Android side. Needs: pip install playwright pillow"""
import json,os,re,tempfile,http.server,threading
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__)); W=os.path.join(HERE,'..','www'); OUT=os.environ.get('SHOTS') or tempfile.mkdtemp(); os.makedirs(OUT,exist_ok=True)
# simple original food pictures for the test only
from PIL import Image,ImageDraw,ImageFilter
import random
def pic(seed,cols,bg):
    random.seed(seed); im=Image.new('RGB',(700,700),bg); d=ImageDraw.Draw(im)
    for _ in range(420):
        x,y=random.gauss(350,150),random.gauss(350,150); r=random.randint(12,46); c=random.choice(cols); d.ellipse((x-r,y-r*.7,x+r,y+r*.7),fill=c)
    im=im.filter(ImageFilter.GaussianBlur(1.6)); p=os.path.join(OUT,f'pic{seed}.jpg'); im.save(p,quality=88); return open(p,'rb').read()
PICS={'pa.jpg':pic(1,['#4e8b3a','#79b356','#d94f3a','#f4e3b2','#2f5d2a','#f2a93b'],'#2c2a26'),'pb.jpg':pic(2,['#e7b65c','#c9772e','#f3dba4','#8d4a1f','#5e8f3f'],'#e9d8b6'),'pc.jpg':pic(3,['#b5382a','#e06a3c','#f3c98b','#6c8f3a','#7a1f18'],'#3a1c16')}
PAGE='<html><head><title>Mushroom pie</title><script type="application/ld+json">'+json.dumps({'@type':'Recipe','name':'Mushroom pie','description':'A simple pie for a cold evening.','image':'https://cdn.x/pa.jpg','recipeYield':'6 servings','totalTime':'PT1H20M','recipeIngredient':['1 1/2 cups all-purpose flour','1 stick butter','1 pound mushrooms, sliced','1 cup heavy cream','2 ounces parmesan','1 onion, chopped','1 tsp salt'],'recipeInstructions':[{'@type':'HowToStep','text':'Preheat the oven to 375 degrees F.'},{'@type':'HowToStep','text':'Fry the mushrooms and the onion for 10 minutes.'},{'@type':'HowToStep','text':'Add 1 cup cream, fill the pie and bake in a 9-inch pan for 40 minutes.'}]})+'</script></head><body></body></html>'
IGCAP="CREAMY LEMON CHICKEN ORZO 🍋\n\nServes 4\n\nIngredients:\n• 1 lb chicken thighs\n• 1 1/2 cups orzo\n• 3 cups chicken broth\n• 1/2 cup heavy cream\n• 1/2 cup grated parmesan\n• 2 tbsp butter\n• 3 cloves garlic, minced\n• 1 lemon, juice + zest\n\nInstructions:\n1️⃣ Season the chicken and sear in butter over medium heat, 5 min per side.\n2️⃣ Add garlic and orzo, toast 1 minute.\n3️⃣ Pour in 3 cups broth, cover and simmer 10 minutes at low heat.\n4️⃣ Stir in 1/2 cup cream, parmesan and lemon.\n#orzo"
FETCH={
 'https://recipes.example.com/pie':PAGE,
 'https://www.instagram.com/p/ABC123/embed/captioned/':'<html><img class="EmbeddedMediaImage" src="https://cdn.x/pb.jpg"><div class="Caption"><a class="CaptionUsername">lea</a><br>'+IGCAP.replace('\n','<br>')+'</div></html>',
 'https://www.youtube.com/watch?v=abcdefghijk':'<html><head><meta property="og:title" content="Harira"><meta property="og:image" content="https://i.ytimg.com/pa.jpg"></head><script>x={"shortDescription":"My harira. Shop: https://amzn.to/x","lengthSeconds":"845"}</script></html>',
 'https://www.tiktok.com/@b/video/2':'<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">'+json.dumps({'__DEFAULT_SCOPE__':{'webapp.video-detail':{'itemInfo':{'itemStruct':{'desc':'feta pasta #fyp','author':{},'video':{'duration':52,'cover':'https://cdn.x/pb.jpg','playAddr':'https://v16-webapp-prime.tiktok.com/video/tos/a/?mime_type=video_mp4','bitrateInfo':[{'CodecType':'h265_hvc1','PlayAddr':{'UrlList':['https://cdn.tt/h265'],'Width':720,'Height':1280,'DataSize':900}},{'CodecType':'h264','PlayAddr':{'UrlList':['https://cdn.tt/big'],'Width':1080,'Height':1920,'DataSize':9000}},{'CodecType':'h264','PlayAddr':{'UrlList':['https://cdn.tt/good'],'Width':576,'Height':1024,'DataSize':3000}},{'CodecType':'h264','PlayAddr':{'UrlList':['https://cdn.tt/tiny'],'Width':360,'Height':640,'DataSize':800}}]}}}}}})+'</script></html>',
 'https://vm.tiktok.com/ZM1/':'<html></html>','https://vm.tiktok.com/ZM2/':'<html></html>',
 'https://www.tiktok.com/oembed?url=https%3A%2F%2Fwww.tiktok.com%2F%40a%2Fvideo%2F1':json.dumps({'title':'The BEST pasta ever 🤤 full recipe in the video #pasta','thumbnail_url':'https://cdn.x/pc.jpg'}),
}
MOCK='''(()=>{const res={},FE=%s;let store=localStorage.st||'',shared='';window.__calls=[];
const fin=(id,o)=>{res[id]=JSON.stringify(o);setTimeout(()=>App.done(id),30)};
window.Android={signOut:()=>__calls.push('signOut'),tidy:()=>__calls.push('tidy'),load:()=>localStorage.st||'',save:s=>{localStorage.st=s;return true},take:id=>{const r=res[id];delete res[id];return r||'{}'},takeShared:()=>{const s=window.__sh||'';window.__sh='';return s},
fetch:(id,u)=>{__calls.push('fetch '+u);let url=u;if(u.includes('vm.tiktok'))url='https://www.tiktok.com/@a/video/1?x=1';fin(id,{status:FE[u]?200:404,url,body:FE[u]||''})},render:(id,u)=>{__calls.push('render '+u);fin(id,{status:200,url:u,body:''})},browse:(id,u)=>{__calls.push('browse '+u);fin(id,window.__br||{status:0,cancelled:true,body:''})},
photo:(id,u)=>{__calls.push('photo '+u);fin(id,{name:u.includes('pb')?'pb.jpg':u.includes('pc')?'pc.jpg':'pa.jpg'})},photoData:()=>'pa.jpg',dropPhoto:n=>__calls.push('drop '+n),clip:()=>window.__clip||'',openLink:u=>__calls.push('open '+u),sendText:(t,c)=>__calls.push('send '+c+' '+t),backup:(id,j)=>{window.__bk=j;fin(id,{ok:true})},takeVideo:()=>{const s=window.__vid||'';window.__vid='';return s},hasKey:()=>!!localStorage.gk,dropKey:()=>localStorage.removeItem('gk'),checkKey:(id,k)=>{if(k==='good')localStorage.gk=k;fin(id,k==='good'?{status:200,body:JSON.stringify({models:[{name:'models/gemini-3.5-flash-lite'},{name:'models/gemini-3.1-flash-lite'},{name:'models/gemini-3.8-flash'},{name:'models/gemini-3.8-flash-tts'}]})}:{status:400,body:'{"error":{"message":"API key not valid"}}'})},
video:(id,j)=>{__calls.push('video '+j);const o=JSON.parse(j);fin(id,{files:window.__novideo?[]:o.photos?o.urls.map((u,i)=>({name:'s'+i+'.jpg'})):o.urls.length?[{name:'v1.mp4',seconds:48}]:[]})},pickVideo:id=>fin(id,{name:'v9.mp4'}),seconds:()=>40,frame:(n,s)=>{__calls.push('frame '+n+' '+s);return 'pc.jpg'},
gemini:(id,m,b,f)=>{__calls.push('gemini '+m+' '+f);window.__body=b;const r=(window.__ai||[]).length>1?window.__ai.shift():(window.__ai||[])[0];fin(id,r)},openGemini:q=>__calls.push('gemapp '+q),restore:id=>fin(id,{ok:true,json:window.__bk}),awake:v=>window.__awake=v,bars:v=>window.__bars=v}})();'''%json.dumps(FETCH)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=W,**k)
    def log_message(s,*a): pass
    def do_GET(s):
        if s.path.startswith('/img/'):
            b=PICS.get(s.path[5:],PICS['pa.jpg']); s.send_response(200); s.send_header('Content-Type','image/jpeg'); s.end_headers(); s.wfile.write(b)
        else: super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
ok=True
def check(n,c):
    global ok; print(('PASS ' if c else 'FAIL ')+n); ok=ok and bool(c)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox'])
    cx=b.new_context(viewport={'width':412,'height':892},device_scale_factor=2,has_touch=True,is_mobile=True); cx.add_init_script(MOCK); pg=cx.new_page(); pg.set_default_timeout(6000)
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    shot=lambda n,full=False:(pg.wait_for_timeout(250),pg.screenshot(path=f'{OUT}/{n}.png',full_page=full))
    tx=lambda: pg.inner_text('body')
    pg.goto('http://127.0.0.1:8765/index.html'); shot('01_hello1'); pg.click('.go'); shot('02_hello2'); pg.click('.go'); shot('03_hello3'); check('welcome has dark bars',pg.evaluate('__bars')); pg.click('.go')
    check('empty home',"recipe box is empty" in tx()); shot('04_empty')
    # website
    pg.click('#bar .plus'); shot('05_add'); pg.evaluate("window.__clip='look https://recipes.example.com/pie'"); pg.click('text=Paste >> nth=0'); pg.wait_for_selector('.savebar'); check('screen stays on',pg.evaluate('__awake')); shot('06_draft'); shot('06_draft_full',True)
    t=tx(); print(t[:900]); check('no US units left',not re.search(r'\b\d[\d/ ½¼]*\s*(cups?|ounces?|oz|pounds?|lbs?|inch)\b|°F',t.split('Ingredients')[1]))
    pg.click('.savebar .chip >> text=Dinner'); pg.click('text=Save recipe'); check('saved',pg.evaluate("JSON.parse(localStorage.st).recipes.length")==1); shot('07_saved')
    a=pg.inner_text('.ing'); pg.click('[data-v="2"][data-a=mult]'); check('double changes amounts',pg.inner_text('.ing')!=a); pg.click('[data-a=less]'); pg.click('[data-v="1"][data-a=mult]'); check('reset restores',pg.inner_text('.ing')==a)
    pg.evaluate('App.back()'); check('back home','Hello 👋' in tx())
    # instagram by share
    pg.evaluate("window.__sh='https://www.instagram.com/reel/ABC123/?igsh=z';App.shared()"); pg.wait_for_selector('.savebar'); t=tx(); check('instagram caption','450 g' in t and '720 ml' in t and 'Creamy lemon chicken orzo' in t); shot('08_ig',True)
    pg.click('[data-a=less]'); pg.click('[data-a=less]'); t=tx(); check('ingredients halved','225 g' in t and '360 ml' in t); s=pg.inner_text('.steps'); check('steps scaled with ingredients','360 ml broth' in s and '60 ml cream' in s and '10 minutes' in s); print(s)
    pg.click('.savebar .chip >> text=Dinner'); pg.click('text=Save recipe'); pg.evaluate('App.back()')
    # tiktok without recipe
    pg.click('#bar .plus'); pg.fill('#url','https://vm.tiktok.com/ZM1/'); pg.click('text=Read recipe'); pg.wait_for_selector('text=Not quite there'); shot('09_stuck'); print(pg.evaluate('__calls.slice(-6)'))
    pg.click('[data-a=stucktext]'); shot('10_text'); pg.click('[data-a=claude]'); check('claude gets text',pg.evaluate("__calls.at(-1).startsWith('send true')"))
    pg.evaluate("window.__clip='Title: Tomato pasta\\nServes: 2\\n\\nIngredients:\\n- 7 oz spaghetti\\n- 2 cups cherry tomatoes\\n- 3 tbsp olive oil\\n- 2 cloves garlic\\n\\nSteps:\\n1. Boil the pasta.\\n2. Roast the tomatoes at 400°F for 20 minutes.\\n3. Toss everything.'"); pg.click('[data-a=pastetext]'); pg.click('[data-a=readtext]'); pg.wait_for_selector('.savebar'); t=tx(); check('claude reply read','200 g' in t and '200°C' in t and '300 g' in t); check('keeps tiktok photo',pg.evaluate("document.querySelector('.hero img').src.includes('pc.jpg')")); pg.click('.savebar .chip >> text=Lunch'); pg.click('text=Save recipe'); pg.evaluate('App.back()')
    # ---- video reader ----
    AI=lambda **k: {'status':200,'body':json.dumps({'candidates':[{'content':{'parts':[{'text':'thinking','thought':True},{'text':json.dumps({**{'isRecipe':True,'title':'Baked feta pasta','description':'Creamy oven pasta.','servings':0,'minutes':35,'cuisine':'Greek','mealType':'dinner','ingredients':['7 oz feta','2 cups cherry tomatoes','olive oil','8 oz pasta','pinch of salt'],'steps':['Bake feta and tomatoes with olive oil at 400°F for 30 minutes.','Boil the pasta.','Mix everything.'],'noAmount':['olive oil'],'dishSecond':41},**k})}]}}]})}
    n0=pg.evaluate("JSON.parse(localStorage.st).recipes.length")
    pg.evaluate("window.__sh='https://vm.tiktok.com/ZM2/';App.shared()"); pg.wait_for_selector('text=Not quite there'); check('without key: offers the video reader','Turn on the video reader' in tx() and 'free Gemini app' in tx()); shot('21_nokey')
    pg.click('[data-a=gemapp]'); check('free route copies the question',pg.evaluate("__calls.at(-1).startsWith('gemapp Watch the attached')")); pg.evaluate('App.back()'); pg.evaluate('App.back()')
    pg.click('[aria-label=Settings]'); pg.click('.set[data-v=reader]'); shot('22_reader',True); pg.fill('#key','bad'); pg.click('[data-a=savekey]'); pg.wait_for_selector('text=does not accept this key'); pg.fill('#key','good'); pg.click('[data-a=savekey]'); pg.wait_for_selector('text=The video reader is on.'); shot('23_reader_on'); check('key not in saved data','good' not in pg.evaluate('localStorage.st')); pg.evaluate('App.back()'); pg.evaluate('App.back()')
    # tiktok: video, not caption
    pg.evaluate("a=>window.__ai=a",[AI()]); pg.evaluate("window.__calls=[];window.__sh='https://www.tiktok.com/@b/video/2';App.shared()"); pg.wait_for_selector('.savebar'); t=tx(); c=pg.evaluate('__calls'); 
    check('tiktok read from video','200 g' in t and 'feta' in t and '300 g' in t and '200°C' in t); check('best quality link first',json.loads([x for x in c if x.startswith('video ')][0][6:])['urls'][:2]==['https://cdn.tt/good','https://cdn.tt/big']); check('cheap model first',[x for x in c if x.startswith('gemini')]==['gemini gemini-3.5-flash-lite ["v1.mp4"]']); check('missing amount shown','no amount for: olive oil' in t); check('portions flagged','assumes 4' in t); q=json.loads(pg.evaluate('__body')); check('caption passed only as help','feta pasta #fyp' in q['contents'][0]['parts'][0]['text'] and q['generationConfig']['mediaResolution']=='MEDIA_RESOLUTION_HIGH'); shot('24_video',True)
    pg.evaluate("a=>window.__ai=a",[AI(ingredients=['7 oz feta','2 cups cherry tomatoes','3 tbsp olive oil','8 oz pasta','1 tsp chili flakes'],noAmount=[])]); pg.click('[data-a=careful]'); pg.wait_for_selector('text=chili flakes'); check('second look uses stronger model',pg.evaluate("__calls.at(-1).includes('gemini-3.8-flash')")); check('warning gone','no amount' not in tx()); pg.click('text=Save recipe')
    # youtube goes by link
    pg.evaluate("a=>window.__ai=a",[{'status':400,'body':'{"error":{"message":"Unknown name responseFormat"}}'},AI(title='Harira',ingredients=['200 g lentils','2 tomatoes'])]); pg.evaluate("window.__calls=[];window.__sh='https://youtu.be/abcdefghijk?si=1';App.shared()"); pg.evaluate("0"); pg.wait_for_selector('.savebar'); q=json.loads(pg.evaluate('__body')); c=pg.evaluate('__calls'); check('youtube link passed straight',q['contents'][0]['parts'][0]=={'file_data':{'file_uri':'https://www.youtube.com/watch?v=abcdefghijk'}} and not [x for x in c if x.startswith('video ')]); check('older request form tried after refusal',q['generationConfig'].get('responseMimeType')=='application/json'); pg.click('text=Save recipe')
    # instagram via hidden page failing -> asks to open it; then opened page delivers the video
    pg.evaluate("window.__novideo=true;window.__ai=[]"); pg.evaluate("window.__sh='https://www.instagram.com/reel/ZZZ999/';App.shared()"); pg.wait_for_selector('text=Not quite there'); check('instagram blocked: clear message','play it for a few seconds' in tx()); shot('25_novideo')
    pg.evaluate("a=>{window.__novideo=false;window.__ai=a;window.__br={status:200,url:'https://www.instagram.com/reel/ZZZ999/',body:'<html></html>',media:['https://scontent.cdninstagram.com/v.mp4?x=1']}}",[AI(title='Msemen')]); pg.click('[data-a=browse]'); pg.wait_for_selector('.savebar'); check('opened page gives the video','Msemen' in tx()); pg.click('text=Save recipe')
    # shared video file, no url: frame of the finished dish is the photo
    pg.evaluate("window.__calls=[];window.__vid='v7.mp4';App.shared()"); pg.wait_for_selector('.savebar'); check('shared video file',pg.evaluate("__calls.includes('frame v7.mp4 41')") and 'Msemen' in tx()); pg.click('text=Save recipe')
    # not a recipe, and no credit
    pg.evaluate("a=>window.__ai=a",[AI(isRecipe=False)]); pg.evaluate("window.__sh='https://www.tiktok.com/@b/video/2';App.shared()"); pg.wait_for_selector('[data-a=again]'); pg.click('[data-a=again]'); pg.wait_for_selector('text=does not show a recipe'); 
    pg.evaluate("a=>window.__ai=a",[{'status':402,'body':'{"error":{"message":"Prepay credits depleted"}}'}]); pg.click('[data-a=retry]'); pg.wait_for_selector('text=credit is used up'); shot('26_credit'); pg.evaluate("a=>window.__ai=a",[AI(title='Feta pasta two')]); pg.click('[data-a=retry]'); pg.wait_for_selector('.savebar'); pg.evaluate('App.back()'); pg.click('[data-a=discard]')
    n1=pg.evaluate("JSON.parse(localStorage.st).recipes.length"); check('four video recipes saved',n1==n0+4)
    # reading again replaces instead of duplicating
    pg.click('.card >> text=Harira'); pg.evaluate("a=>window.__ai=a",[AI(title='Harira better')]); pg.click('[aria-label="Recipe options"]'); shot('27_menu'); pg.click('text=Read it again from the video'); pg.wait_for_selector('.savebar'); pg.click('text=Save recipe'); check('read again replaces',pg.evaluate("JSON.parse(localStorage.st).recipes.length")==n1 and 'Harira better' in tx())
    pg.evaluate("(()=>{const s=JSON.parse(localStorage.st);s.recipes=s.recipes.slice(-%d);localStorage.st=JSON.stringify(s);localStorage.removeItem('gk')})()"%n0); pg.reload()
    # duplicate
    pg.click('#bar .plus'); pg.fill('#url','https://www.instagram.com/reel/ABC123/'); pg.click('text=Read recipe'); check('duplicate notice','already saved' in tx()); pg.evaluate('App.back()'); pg.evaluate('App.back()')
    pg.evaluate('window.scrollTo(0,0)'); shot('11_home'); shot('11_home_full',True)
    pg.fill('#q','orzo'); check('search',pg.locator('.card').count()==1); pg.fill('#q',''); 
    pg.click('.cat >> text=Lunch'); check('category filter',pg.locator('.card').count()==1); pg.click('.cat >> text=Lunch')
    # category create
    pg.click('.cat >> text=New'); pg.fill('#cn','Ramadan'); pg.click('.icons button >> nth=12'); shot('12_newcat'); pg.click('[data-a=savecat]'); check('new category','Ramadan' in tx()); pg.click('text=Edit >> nth=0'); shot('13_cats'); pg.click('[aria-label="Edit Ramadan"]'); pg.fill('#cn','Iftar'); pg.click('[data-a=savecat]'); check('rename','Iftar' in tx() and 'Ramadan' not in tx()); pg.evaluate('App.back()')
    # kitchen
    pg.click('#bar >> text=My kitchen'); shot('14_kitchen0'); pg.fill('#ing','spaghetti, tomato, garlic'); pg.keyboard.press('Enter'); shot('15_kitchen',True); t=tx(); check('match ready','Ready to cook' in t and 'Tomato pasta' in t); check('match almost','Almost there' in t)
    pg.click('#bar >> text=Recipes'); pg.click('[aria-label=Menu]'); shot('16_menu'); pg.click('.act >> text=Settings'); shot('17_settings',True)
    pg.click('[role=radio] >> nth=1'); pg.evaluate('App.back()'); pg.click('.card >> nth=0'); t=tx(); check('US everywhere','7 oz' in t and '2 cups' in t and '400°F' in t); shot('18_us'); pg.evaluate('App.back()')
    pg.click('[aria-label=Settings]'); pg.click('[role=radio] >> nth=0'); 
    # backup, wipe, restore
    pg.click('[data-a=backup]'); pg.wait_for_timeout(100); pg.evaluate("(()=>{const s=JSON.parse(localStorage.st);s.recipes=[];localStorage.st=JSON.stringify(s)})()"); keep=pg.evaluate('__bk'); pg.reload(); pg.evaluate("b=>window.__bk=b",keep); pg.click('[aria-label=Settings]'); pg.click('[data-a=restore]'); pg.wait_for_timeout(200); check('restore',pg.evaluate("JSON.parse(localStorage.st).recipes.length")==3); pg.evaluate('App.back()')
    # ---- a hostile backup file must not get anything onto the screen ----
    n2=pg.evaluate("JSON.parse(localStorage.st).recipes.length")
    evil={'v':1,'settings':{'units':'x"><img src=x>','name':'<b>x</b>','models':'no','face':'../../key'},'cats':[{'id':'c9"><h1 id=pwn>','name':'bad','icon':'bowl'},{'id':'c8','name':'<h1 id=pwn>Cat</h1>','icon':'constructor'}],'recipes':[
      {'id':'a"><h1 id=pwn>','title':'t','ingredients':['1 egg'],'steps':['x']},
      {'id':'good1','title':'<h1 id=pwn>Title</h1><script>window.pwn=1</script>','image':'x" onerror="window.pwn=1','ingredients':['1 <h1 id=pwn>egg</h1>',{'a':1}],'steps':['<img src=x onerror=window.pwn=1>',None],'kcal':'<h1 id=pwn>','minutes':'<h1 id=pwn>','servings':'<h1 id=pwn>','rating':'5','url':'javascript:window.pwn=1','cats':['c8','c9"><h1 id=pwn>'],'desc':{'x':1}}]}
    keep2=pg.evaluate('localStorage.st'); pg.evaluate("b=>window.__bk=b",json.dumps(evil)); pg.evaluate("App.back()"); pg.click('[aria-label=Settings]'); pg.click('[data-a=restore]'); pg.wait_for_timeout(200)
    check('hostile backup: only the clean part is taken',pg.evaluate("JSON.parse(localStorage.st).recipes.length")==n2+1); check('hostile backup: my settings stay',pg.evaluate("JSON.parse(localStorage.st).settings.units")=='metric')
    pg.evaluate("App.back()"); bad=lambda: pg.evaluate("document.querySelectorAll('#pwn').length+(window.pwn||0)"); b1=bad(); pg.click('.card >> text=Title'); b2=bad(); check('hostile backup: shown as plain text',b1==0 and b2==0 and '<h1 id=pwn>' in tx()); check('hostile backup: unsafe link dropped',pg.locator('[data-a=orig]').count()==0); pg.evaluate("App.back()"); pg.click('[aria-label=Menu]'); pg.click('.act >> text=Categories'); check('hostile backup: categories',bad()==0); pg.evaluate("App.back()")
    pg.evaluate("s=>localStorage.st=s",keep2); pg.reload(); check('saved data is unchanged by the checks',pg.evaluate("(()=>{const a=JSON.parse(localStorage.st);document.querySelector('[aria-label=Settings]').click();document.querySelectorAll('[role=radio]')[0].click();const b=JSON.parse(localStorage.st);const k=['id','added','title','desc','image','servings','unit','minutes','kcal','cuisine','url','ingredients','steps','cats'];return a.recipes.length===b.recipes.length&&a.recipes.every((r,i)=>k.every(x=>JSON.stringify(r[x]??null)===JSON.stringify(b.recipes[i][x]??null)||(!r[x]&&!b.recipes[i][x])))&&JSON.stringify(a.cats)===JSON.stringify(b.cats)&&JSON.stringify(a.settings)===JSON.stringify(b.settings)})()"))
    pg.click('[data-a=signout]'); check('sign out',pg.evaluate("__calls.includes('signOut')")); pg.evaluate("App.back()")
    # edit + delete
    pg.click('.card >> nth=0'); pg.click('[aria-label="Recipe options"]'); shot('19_recmenu'); pg.click('text=Edit recipe'); shot('20_edit',True); pg.fill('#e1','Changed <b>name</b>'); pg.click('[data-a=saveedit]'); check('edit + escaping','Changed <b>name</b>' in tx()); pg.click('[aria-label="Recipe options"]'); pg.click('text=Delete recipe'); pg.click('[data-a=del]'); check('deleted',pg.evaluate("JSON.parse(localStorage.st).recipes.length")==2)
    check('back at home leaves app',pg.evaluate('App.back()')==False)
    w=pg.evaluate("document.documentElement.scrollWidth"); check('no sideways scroll',w<=412)
    print('errors',errs); check('no script errors',not [e for e in errs])
    b.close()
print('ALL OK' if ok else 'PROBLEMS')
raise SystemExit(0 if ok else 1)
