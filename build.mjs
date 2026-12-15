import {readFileSync as read,writeFileSync as write,cpSync,mkdirSync,readdirSync,rmSync} from 'node:fs'
const text=f=>read(f,'utf8')
const dest='dist/client/'
mkdirSync('dist/server',{recursive:true})
cpSync('public',dest,{recursive:true})
rmSync(dest+'entries.js',{force:true})
const editor=text('editor.html').replace('/*WRITER*/',()=>text('writer.bundle.js')+'\n'+text('format.js'))
new Function(editor.split('<script>')[1].split('</script>')[0])
const migration=JSON.parse(text('migration-v2.json'))
write('dist/server/index.js',text('worker.mjs').replace('READING_PLAN',()=>JSON.stringify([1,2].map(v=>JSON.parse(text('reading-v'+v+'.json'))))).replace('TRAFFIC_CODE',()=>text('traffic.mjs')).replace('BASE_ROWS',()=>JSON.stringify(migration)).replace('LOGIN_TEMPLATE',()=>JSON.stringify(text('login.html').replace('OPENAI_MARK',()=>text('openai.svg')))).replace('ADMIN_HTML',()=>JSON.stringify(editor)))
const client=['format.js','player.js','chronicle.js','content.js'].map(text).join('\n')
new Function(client)
new Function(text('public/site.js'))
write(dest+'content.js',client)
write(dest+'player.css',text('public/player.css')+'\n'+text('format.css'))
const load='<link rel="stylesheet" href="/player.css"><script src="/content.js"></script>'
for(const file of readdirSync('public').filter(f=>f.endsWith('.html'))){
 let s=text('public/'+file)
 if(file==='timeline.html')s=s.replace('<script>',load+'<script>marsContent.then(()=>{').replace('</script></html>','})</script></html>')
 else if(file==='encyclopedia.html')s=s.replace('<script src="entries.js"></script>',load)
 else if(['index.html','article.html','artifacts.html','factions.html','map.html','game-4.html'].includes(file))s=s.replace('</body>',load+'</body>')
 s=s.replace(/<\/head>|<body\b|<title>/i,m=>'<script defer src="/traffic.js"></script>'+m)
 if(!s.includes('/traffic.js'))throw Error(file)
 write(dest+file,s)
}
for(const row of Object.values(migration.live))if(row.id.startsWith('entry-'))cpSync(dest+'article.html',dest+row.id)
write(dest+'search.js','marsContent.then(()=>{\n'+text('public/search.js')+'\n})')
