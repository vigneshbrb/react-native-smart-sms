// Renders the Play Store icon and feature graphic from the logo source (logo.js).
// Usage: node store/graphics/render.js store/graphics   (needs playwright)
const {chromium} = require('playwright');
const {iconSvg} = require('./logo');
const out = process.argv[2];

// Light category tones, same values as CATEGORY_TONES.light in src/theme/tokens.ts.
const CAT = {
  Personal: ['#D8E2FF', '#001A41'], OTP: ['#98F7B5', '#00210E'], Transactions: ['#FFDEA1', '#261900'],
  Updates: ['#97F0FF', '#001F24'], Promotions: ['#FFD6FE', '#35003F'], Spam: ['#FFDAD6', '#410002'],
};
const font = `-apple-system, 'SF Pro Display', 'Inter Display', Inter, system-ui, Roboto, sans-serif`;
const chip = (name, selected) => {
  const [bg, fg] = CAT[name];
  return `<span style="display:inline-block;margin:0 8px 10px 0;padding:7px 16px;border-radius:12px;font-size:18px;font-weight:${selected ? 700 : 600};${
    selected ? `background:${bg};color:${fg}` : `border:1.5px solid #79747E;color:#49454F`}">${name}</span>`;
};
const row = (name, title, text) => {
  const [bg, fg] = CAT[name];
  return `<div style="display:flex;gap:14px;align-items:center;margin-top:14px">
    <div style="width:44px;height:44px;border-radius:22px;background:${bg}"></div>
    <div style="flex:1"><div style="font-size:18px;font-weight:700;color:#1d1d1f">${title}</div>
    <span style="display:inline-block;margin:3px 0;padding:2px 10px;border-radius:8px;background:${bg};color:${fg};font-size:13px;font-weight:700">${name}</span>
    <div style="font-size:15px;color:#49454F">${text}</div></div></div>`;
};

const icon = `<html><body style="margin:0">${iconSvg(512, {crop: true})}</body></html>`;
const feature = `<html><body style="margin:0;font-family:${font}">
<div style="width:1024px;height:500px;background:#f5f5f7;position:relative;overflow:hidden">
  <div style="position:absolute;left:64px;top:84px;width:470px">
    <div style="width:88px;height:88px;border-radius:24px;overflow:hidden;margin-bottom:26px">${iconSvg(88, {crop: true})}</div>
    <div style="font-size:48px;line-height:54px;font-weight:700;letter-spacing:-1.5px;color:#1d1d1f">Your OTP, instantly.</div>
    <div style="font-size:48px;line-height:54px;font-weight:700;letter-spacing:-1.5px;color:#0B7340">Your SMS, sorted.</div>
    <div style="margin-top:20px;font-size:24px;line-height:32px;font-weight:600;color:#6e6e73">Color-coded categories · No internet permission</div>
  </div>
  <div style="position:absolute;right:56px;top:64px;width:380px;background:#ffffff;border-radius:30px;box-shadow:0 10px 28px rgba(0,0,0,0.12);padding:24px 26px">
    <div>${chip('OTP', true)}${chip('Personal')}${chip('Transactions')}</div>
    ${row('OTP', 'HDFCBK', '845210 is your OTP for login.')}
    ${row('Personal', 'Asha', 'Are you coming for dinner?')}
    ${row('Transactions', 'AX-HDFCBK', 'Rs 2,000 debited from A/c XX1234')}
    ${row('Promotions', 'JD-MYNTRA', 'Flat 50% off on shoes')}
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
