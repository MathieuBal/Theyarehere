// Exécuter avec ADMIN_PIN et une origine locale pour les workers.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu']});
  try{
    const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    p.setDefaultTimeout(5000);
    await p.goto('http://127.0.0.1:8412/');
    await p.waitForFunction(()=>writable);
    const normal=()=>p.evaluate(()=>[localStorage.getItem(STORE),localStorage.getItem(backup)]);
    const before=await normal();
    const gate=async()=>{await p.tap('#sound');await p.tap('#adminMode')};
    const enter=async code=>{await p.fill('#adminPin',code);await p.tap('#adminGate button')};
    const pin=process.env.ADMIN_PIN;
    await gate();
    await enter((Number(pin[0])+1)%10+pin.slice(1));
    await p.waitForSelector('#adminError:not(:empty)');
    await enter(pin);
    await p.waitForSelector('#adminLevel');
    assert.match(await p.innerText('#wallet'),/∞.*∞/s);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.tap('#vault');await p.tap('[data-vault=built]');
    await p.keyboard.press('Escape');
    await p.tap('[data-tab=collection]');await p.tap('#draw');
    await p.keyboard.press('Escape');
    await p.tap('[data-tab=missions]');
    await p.fill('#adminLevel','14');await p.tap('#adminLevelForm button');
    await p.waitForFunction(()=>battle?.n===14&&simulation&&battle.s.t>0);
    await p.tap('#pause');await p.tap('#quit');
    assert.ok(await p.evaluate(()=>v.vault.built&&v.gold===Infinity&&v.gems===Infinity&&(v.equippedHero||Siege.learned(v).length)));
    assert.deepEqual(await normal(),before);
    await gate();
    assert.deepEqual(JSON.parse((await normal())[0]).v,JSON.parse(before[0]).v);
    await gate();await enter(pin);
    await p.waitForSelector('#adminLevel');
    assert.ok(await p.evaluate(()=>v.vault.built&&v.maxLevel===14));
    await p.reload();await p.waitForFunction(()=>writable);
    assert.ok(await p.evaluate(()=>!adminSession&&!v.admin&&!v.vault.built&&v.maxLevel===1));
    assert.deepEqual(errors,[]);
    console.log('Admin mobile OK');
  }finally{await browser.close()}
})();
