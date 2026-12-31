import {defineConfig} from 'vite';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
// После сборки собирает игру в один файл: его можно открыть двойным кликом без сервера.
const single={name:'single',apply:'build',closeBundle(){let h=readFileSync('dist/index.html','utf8');for(const f of readdirSync('dist/assets')){const s=readFileSync('dist/assets/'+f,'utf8');if(f.endsWith('.css'))h=h.replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+s+'</style>');if(f.endsWith('.js')){h=h.replace(/<script type="module"[^>]*><\/script>/,'');h=h.replace('</body>',()=>'<script type="module">'+s.replaceAll('</script','<\\/script')+'</script></body>')}}writeFileSync('Drone Islands.html',h);mkdirSync('docs',{recursive:true});writeFileSync('docs/index.html',h)/* отсюда сайт берёт GitHub Pages */}};
export default defineConfig({base:'./',plugins:[single],build:{assetsInlineLimit:1e8,cssCodeSplit:false,chunkSizeWarningLimit:9000,modulePreload:false}});
