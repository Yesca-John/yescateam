// Loopback-only sample journey. This file is not a Next.js route or production bypass.
// It imports no Firebase code and never sends OTPs, creates payments or writes data.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const folder = fs
  .readdirSync(path.resolve('node_modules/.pnpm'))
  .find((name) => /^esbuild@\d/.test(name));
const esbuild = require(
  require.resolve('esbuild', {
    paths: [path.resolve('node_modules/.pnpm', folder, 'node_modules')],
  }),
);
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'yesca-yc27-preview-'));
const source = `
import React, {useCallback,useState,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {YC27RegistrationFlow} from './src/components/registration/YC27RegistrationFlow';
import {YC27PaymentPanel} from './src/components/registration/YC27PaymentPanel';
import {OTPCodeInput} from './src/components/auth/OTPCodeInput';
const person = {member_id:'SAMPLE0001',details:{full_name:'Sample Attendee',phone_number:'9000000001',dob:'2003-01-14',gender:'M',believer:'yes',church_name:'Sample church',address:'Sample town',fathername:'Sample parent'},attended_camps:['YC26'],previous_age:23,previous_camp_year:2026};
function Preview(){
 const [scenario,setScenario]=useState('new');
 const [otp,setOtp]=useState(['','','','','','']);
 const [completedCode,setCompletedCode]=useState('');
 const [completionCount,setCompletionCount]=useState(0);
 const otpRefs=useRef([]);
 const [checkoutNotice,setCheckoutNotice]=useState('');
 const paymentView={draft_id:'00000000-0000-4000-8000-000000000001',full_name:'Sample Attendee',registration_type:'faithbox',fee_paise:10000,extra_contribution_paise:20000,total_paise:30000,order_id:'YC27_'+'a'.repeat(32),registration_id:scenario==='payment-confirmed'?'YC27-YESCA-SAMPLE':null,member_id:scenario==='payment-confirmed'?'YESCA-SAMPLE':null,registration_number:1,warning:'',checkout_open:true,status:scenario==='payment-confirmed'?'confirmed':scenario==='payment-review'?'review_required':scenario==='payment-failed'?'draft':'payment_pending',payment_status:scenario==='payment-confirmed'?'completed':scenario==='payment-failed'?'failed':scenario==='payment-review'?'review_required':'pending',redirect_url:scenario==='payment-pending'?'https://mercury.phonepe.com/sample-only':null,can_retry:scenario==='payment-failed'};
 const sampleLoad=useCallback(async()=>paymentView,[scenario]);
 const sampleStart=useCallback(async()=>({...paymentView,status:'payment_pending',payment_status:'pending',can_retry:false,redirect_url:'https://mercury.phonepe.com/sample-only'}),[scenario]);
 const sampleCheckout=useCallback(()=>setCheckoutNotice('Sample PhonePe checkout selected. No payment was created.'),[]);
 const verify=async(identity)=>{
  if(scenario==='error')throw new Error('Your saved details could not be loaded. Please try again.');
  const p={...person,details:{...person.details,full_name:identity.full_name,phone_number:identity.phone_number}};
  if(scenario==='existing')return [p];
  if(scenario==='age')return [{...p,details:{...p.details,dob:''}}];
  if(scenario==='shared')return [p,{...p,member_id:'SAMPLE0002',details:{...p.details,full_name:identity.full_name+' Junior'}}];
  return [];
 };
 return <><div style={{padding:'12px 16px',background:'#edf4ed',font:'14px Arial',color:'#234e28'}}>ISOLATED SAMPLE PREVIEW · No Firebase, OTPs, payments or saved records. <label>Scenario <select value={scenario} onChange={e=>{setScenario(e.target.value);setCheckoutNotice('')}}><option value="new">New attendee</option><option value="existing">Returning with DOB</option><option value="age">Returning without DOB</option><option value="shared">Shared family number</option><option value="error">Lookup error</option><option value="otp">OTP input only</option><option value="payment-pending">Payment pending</option><option value="payment-confirmed">Payment confirmed</option><option value="payment-failed">Payment failed</option><option value="payment-review">Payment needs review</option></select></label>{checkoutNotice&&<p role="status">{checkoutNotice}</p>}</div>{scenario==='otp'?<main style={{maxWidth:450,margin:'50px auto',padding:16}}><h1>Sample OTP input</h1><p>No codes are sent or verified.</p><OTPCodeInput value={otp} onChange={setOtp} onComplete={code=>{setCompletedCode(code);setCompletionCount(n=>n+1)}} inputRefs={otpRefs}/><p role="status">Completed sample code: {completedCode||'none'}; completions: {completionCount}</p><button onClick={()=>{setOtp(['','','','','','']);setCompletedCode('');setCompletionCount(0)}}>Reset sample code</button></main>:scenario.startsWith('payment-')?<main className="min-h-screen bg-[#fff8f3] px-4 py-10"><YC27PaymentPanel key={scenario} load={sampleLoad} start={sampleStart} openCheckout={sampleCheckout}/></main>:<YC27RegistrationFlow key={scenario} registrationType="normal" verifyIdentity={verify} checkoutOpen onSubmit={async()=>setScenario('payment-pending')}/>}</>;
}
createRoot(document.getElementById('root')).render(<Preview/>);
`;
async function main() {
  const html = await (await fetch('http://127.0.0.1:3027/register')).text();
  const css = [...html.matchAll(/<link[^>]+href="([^"]+\.css[^\"]*)"/g)].map(
    (match) =>
      new URL(match[1].replaceAll('&amp;', '&'), 'http://127.0.0.1:3027').href,
  );
  if (!css.length)
    throw Error(
      'No compiled application CSS found; start the local app first.',
    );
  await esbuild.build({
    stdin: { contents: source, loader: 'tsx', resolveDir: process.cwd() },
    bundle: true,
    outdir: output,
    entryNames: 'preview',
    jsx: 'automatic',
    tsconfig: path.resolve('tsconfig.json'),
    define: { 'process.env.NODE_ENV': '"development"' },
    plugins: [
      {
        name: 'sample-link',
        setup(build) {
          build.onResolve({ filter: /^next\/link$/ }, () => ({
            path: 'link',
            namespace: 'sample',
          }));
          build.onLoad({ filter: /.*/, namespace: 'sample' }, () => ({
            contents:
              "import React from 'react'; export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>}",
            loader: 'jsx',
            resolveDir: process.cwd(),
          }));
        },
      },
    ],
  });
  const page =
    '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YC27 isolated sample journey</title>' +
    css.map((url) => '<link rel="stylesheet" href="' + url + '">').join('') +
    '</head><body style="margin:0"><div id="root"></div><script src="/preview.js"></script></body></html>';
  http
    .createServer((request, response) => {
      if (request.url === '/preview.js') {
        response.setHeader('Content-Type', 'text/javascript');
        response.end(fs.readFileSync(path.join(output, 'preview.js')));
        return;
      }
      response.setHeader('Content-Type', 'text/html');
      response.end(page);
    })
    .listen(4177, '127.0.0.1', () =>
      console.log('Sample-only YC27 preview: http://127.0.0.1:4177'),
    );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
