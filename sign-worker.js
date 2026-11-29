// zsign WASM runtime from Sylva Signer (MIT), running in an isolated worker.
// The worker is terminated after each file so no signing material persists.
self.onmessage = async ({data}) => {
  try {
    importScripts('./wasm/zsign-mobile.js');
    const logs=[];
    const report = line => { line=String(line).replace(/\x1b\[[0-9;]*[mK]/g,'').trim(); if(line) { logs.push(line); self.postMessage({type:'log',line}); } };
    const mod = await createZsignModule({noInitialRun:true,locateFile: name=>new URL('./wasm/'+name,self.location.href).href,print:report,printErr:report});
    const fs=mod.FS;
    for(const dir of ['/blob','/output','/tmp','/work']){try{fs.mkdir(dir);}catch(e){if(e?.errno!==20)throw e;}}
    fs.chdir('/work');
    fs.mount(mod.WORKERFS,{blobs:[{name:'input.ipa',data:data.ipa},{name:'signing.p12',data:data.p12},{name:'profile.mobileprovision',data:data.profile}]},'/blob');
    const args=['-f','-k','/blob/signing.p12','-m','/blob/profile.mobileprovision','-z','1','-o','/output/signed.ipa'];
    if(data.password)args.push('-p',data.password);
    if(data.bundleId)args.push('-b',data.bundleId);
    if(data.appName)args.push('-n',data.appName);
    args.push('/blob/input.ipa');
    let code=0;
    try {const result=await mod.callMain(args);if(Number.isInteger(result))code=result;}
    catch(error){if(Number.isInteger(error?.status))code=error.status;else throw error;}
    if(code!==0){const useful=[...logs].reverse().find(line=>/can.t load p12|password|can.t find paired|can.t find provision/i.test(line));throw Error(useful ? useful.replace(/^>>>\s*/, '') : `Signing failed (zsign exit ${code}): ${logs.slice(-2).join(' ')}`);}
    if(logs.some(line=>/unknown issuer hash/i.test(line)))throw Error('The certificate issuer is not supported by this zsign build. No signed IPA was produced.');
    if(logs.some(line=>/\b(failed|error)\b/i.test(line)))throw Error('zsign reported an error: '+logs.filter(line=>/\b(failed|error)\b/i.test(line)).slice(-2).join(' '));
    if(!logs.some(line=>/Signed OK!/i.test(line)))throw Error('zsign did not confirm successful signing.');
    let bytes;try{bytes=fs.readFile('/output/signed.ipa');}catch{throw Error('zsign did not produce an output file. '+logs.slice(-4).join(' '));}
    if(!bytes.length)throw Error('zsign produced an empty output file.');
    self.postMessage({type:'done',bytes},[bytes.buffer]);
  }catch(error){self.postMessage({type:'error',message:error?.message || JSON.stringify(error) || String(error)});}
};
