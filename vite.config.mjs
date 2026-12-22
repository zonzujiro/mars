import {defineConfig} from 'vite'

// The browser prototype uses whole boards. Mobile ships only the visible crops.
export default defineConfig({
  plugins:[{
    name:'pilot-casing',
    enforce:'pre',
    transform(source,id){
      if(id.endsWith('/prototypes/terminal.css')){
        return source.replace(/--plate:url\(boards\/\w+\.png\);/g,'')
      }
    }
  }]
})
