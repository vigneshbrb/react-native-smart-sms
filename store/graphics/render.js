const {chromium} = require('playwright');
const out = process.argv[2];
const bubble = (s, fg, dot) => `
<svg width="${s}" height="${s}" viewBox="${s===512?'14 14 80 80':'0 0 108 108'}" xmlns="http://www.w3.org/2000/svg">
  <path fill="${fg}" d="M34,32h40a8,8 0 0 1 8,8v24a8,8 0 0 1 -8,8h-22l-12,10v-10h-6a8,8 0 0 1 -8,-8v-24a8,8 0 0 1 8,-8z"/>
  <circle cx="42" cy="52" r="5" fill="${dot}"/><circle cx="54" cy="52" r="5" fill="${dot}"/><circle cx="66" cy="52" r="5" fill="${dot}"/>
</svg>`;
const font = `-apple-system, 'SF Pro Display', 'Inter Display', Inter, system-ui, Roboto, sans-serif`;
const icon = `<html><body style="margin:0"><div style="width:512px;height:512px;background:#1f9d55;display:flex;align-items:center;justify-content:center">
  ${bubble(512, '#ffffff', '#1f9d55')}</div></body></html>`;
const feature = `<html><body style="margin:0;font-family:${font}">
<div style="width:1024px;height:500px;background:#f5f5f7;position:relative;overflow:hidden">
  <div style="position:absolute;left:64px;top:120px;width:470px">
    <div style="font-size:50px;line-height:56px;font-weight:700;letter-spacing:-1.5px;color:#1d1d1f">Your OTP, instantly.</div>
    <div style="font-size:50px;line-height:56px;font-weight:700;letter-spacing:-1.5px;color:#1f9d55">Your SMS, only yours.</div>
    <div style="margin-top:22px;font-size:26px;line-height:34px;font-weight:600;color:#6e6e73">Highlighted codes · Auto categories<br>No internet permission</div>
  </div>
  <div style="position:absolute;right:64px;top:110px;width:360px;background:#ffffff;border-radius:30px;box-shadow:0 10px 28px rgba(0,0,0,0.12);padding:26px 28px">
    <div style="display:flex;align-items:center;gap:14px">
      <div style="width:44px;height:44px;border-radius:22px;background:#1f9d55;display:flex;align-items:center;justify-content:center">${bubble(44,'#fff','#1f9d55')}</div>
      <div style="font-size:20px;font-weight:700;color:#6e6e73;letter-spacing:0.5px">SMART SMS · NOW</div>
    </div>
    <div style="margin-top:18px;font-size:64px;line-height:66px;font-weight:700;letter-spacing:2px;color:#1d1d1f">845210</div>
    <div style="margin-top:6px;font-size:22px;font-weight:600;color:#6e6e73">OTP from your bank</div>
    <div style="margin-top:18px;display:inline-block;background:#e3f4ea;color:#0f7a43;font-size:20px;font-weight:700;padding:10px 22px;border-radius:22px">Copy</div>
  </div>
</div></body></html>`;
(async () => {
  const b = await chromium.launch();
  for (const [name, html, w, h] of [['icon-512.png', icon, 512, 512], ['feature-graphic-1024x500.png', feature, 1024, 500]]) {
    const p = await b.newPage({viewport: {width: w, height: h}, deviceScaleFactor: 1});
    await p.setContent(html);
    await p.screenshot({path: `${out}/${name}`, omitBackground: false});
  }
  await b.close();
})();
