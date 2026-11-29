// Isolated visual QA only. Serves on loopback; no Firebase, credentials, or live sends.
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const http = require('node:http');
const esbuildFolder = fs.readdirSync(path.resolve('node_modules/.pnpm')).find(name => /^esbuild@\d/.test(name));
const esbuild = require(require.resolve('esbuild', { paths: [path.resolve('node_modules/.pnpm', esbuildFolder, 'node_modules')] }));
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'yesca-inbox-preview-'));
const source = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { WhatsAppInbox } from './src/components/admin/whatsapp/WhatsAppInbox';
const now = Date.now();
let items = [
 { phone:'919000000001',contactName:'Sample attendee',lastMessage:'Thank you! Where do I collect my ID card?',lastMessageAt:now-120000,lastInboundAt:now-120000,lastDirection:'inbound',unreadCount:2,status:'open',messageCount:4 },
 { phone:'919000000002',contactName:'Sample volunteer',lastMessage:'Your registration has been confirmed.',lastMessageAt:now-3600000,lastInboundAt:now-3900000,lastDirection:'outbound',unreadCount:0,status:'resolved',messageCount:2 },
 { phone:'919000000003',contactName:'Sample registration enquiry',lastMessage:'Can you help me with my registration?',lastMessageAt:now-7200000,lastInboundAt:now-7200000,lastDirection:'inbound',unreadCount:1,status:'open',messageCount:1 }
];
let messages = [
 {id:'fixture1',phone:items[0].phone,direction:'inbound',type:'text',text:'Hello YESCA team! My camp registration is complete. Could you please help with the next steps?',timestamp:now-3600000,status:'unknown',source:'contact'},
 {id:'fixture2',phone:items[0].phone,direction:'outbound',type:'template',text:'Your registration confirmation has been sent. Please keep your member ID handy.',timestamp:now-3500000,status:'delivered',source:'registration'},
 {id:'fixture3',phone:items[0].phone,direction:'outbound',type:'text',text:'Welcome! You can collect your ID card from the front desk at the camp venue. Our team will help you when you arrive.',timestamp:now-3000000,status:'read',source:'business_app'},
 {id:'fixture4',phone:items[0].phone,direction:'inbound',type:'text',text:'Thank you! Where do I collect my ID card?',timestamp:now-120000,status:'unknown',source:'contact'}
];
const request = async (url,init={}) => {
 if(init.method==='POST') {const body=JSON.parse(init.body);messages.push({id:crypto.randomUUID(),phone:items[0].phone,direction:'outbound',type:'text',text:body.text,timestamp:Date.now(),status:'accepted',source:'admin',actorName:'YESCA team'});return {success:true};}
 if(init.method==='PATCH') {items=items.map(item=>url.endsWith(item.phone)?{...item,status:JSON.parse(init.body).status}:item);return {success:true};}
 if(url==='/api/admin/whatsapp') return { items:[...items], overview:{conversations:3,unread:3,inbound:4,outbound:3,failed:0},connection:{provider:'dualhook',sendingReady:true,accountConfigured:true,phoneNumberConfigured:true,verificationConfigured:true,webhookReady:true,missing:[],webhookUrl:'https://example.test/api/webhooks/whatsapp',secureWebhookUrl:null},hasMore:false,nextCursor:null };
 const phone=url.split('/').at(-1).split('?')[0];return {conversation:items.find(item=>item.phone===phone),messages:phone===items[0].phone?[...messages]:[],hasMore:false,nextCursor:null};
};
createRoot(document.getElementById('root')).render(<WhatsAppInbox request={request}/>);
`;
async function main() {
  await esbuild.build({ stdin: { contents: source, loader: 'tsx', resolveDir: process.cwd() },
    bundle: true, outdir: output, entryNames: 'preview', jsx: 'automatic',
    tsconfig: path.resolve('tsconfig.json'), define: { 'process.env.NODE_ENV': '"development"' },
  });
  const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YESCA inbox · isolated sample preview</title><link rel="stylesheet" href="/preview.css"><style>body{margin:0;--font-geist-sans:Arial}#root{height:100dvh}.fixture-label{position:fixed;right:12px;bottom:1px;font:8px Arial;color:#819086;pointer-events:none;z-index:100}</style></head><body><div id="root"></div><div class="fixture-label">LOCAL PREVIEW · SAMPLE DATA · NO LIVE MESSAGES</div><script src="/preview.js"></script></body></html>';
  http.createServer((req,res) => {
    if (req.url==='/mobile') {res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>360px mobile QA · sample data</title><style>body{margin:0;background:#e6eae8}iframe{display:block;border:0;width:360px;height:800px;margin:12px auto}</style><iframe title="Mobile inbox preview" src="/"></iframe>');return;}
    if(req.url==='/preview.js'||req.url==='/preview.css') {res.setHeader('Content-Type',req.url.endsWith('.js')?'text/javascript':'text/css');res.end(fs.readFileSync(path.join(output,req.url.slice(1))));return;}
    res.setHeader('Content-Type','text/html');res.end(html);
  }).listen(4175,'127.0.0.1',()=>console.log('Isolated inbox preview: http://127.0.0.1:4175 (sample data only)'));
}
main().catch(error=>{console.error(error);process.exit(1)});
