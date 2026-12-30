// Private editor only. No directory listing, request logging, proxy or remote bind.
const {createServer}=require('node:http');
const makePage=require('./build.cjs');
function serve(port=0){
 const html=Buffer.from(makePage());
 const server=createServer((req,res)=>{
   const {port}=server.address();
   const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
     'Content-Security-Policy':"frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
     'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff',
     'X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), clipboard-read=()'};
   if(req.headers.host!=='127.0.0.1:'+port||!['GET','HEAD'].includes(req.method)||req.url!=='/'){
     res.writeHead(404,headers).end();return;
   }
   res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8','Content-Length':html.length});
   res.end(req.method==='HEAD'?undefined:html);
 });
 return new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',
    ()=>ok({server,url:'http://127.0.0.1:'+server.address().port+'/'})));
}
module.exports=serve;
if(require.main===module)serve(8422).then(({url})=>console.log('Aurea Web',url));
