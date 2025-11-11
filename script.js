// Basic SPA navigation for sections
document.addEventListener('DOMContentLoaded', () => {
  const navList = document.getElementById('navList');
  const navToggle = document.getElementById('navToggle');

  // Mobile nav toggle
  if(navToggle && navList){
    navToggle.addEventListener('click', () => {
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!expanded));
      navList.classList.toggle('show');
    });
  }

  // mark active link based on current file
  try{
    const links = document.querySelectorAll('.nav-list a');
    const current = location.pathname.split('/').pop() || 'index.html';
    links.forEach(a => {
      const href = a.getAttribute('href');
      if(!href) return;
      if(href === current || (href === 'index.html' && current === '')){
        a.classList.add('active-link');
      }
    });
  } catch(e){}

  // Set current year in footer
  const yearEl = document.getElementById('year');
  if(yearEl) yearEl.textContent = new Date().getFullYear();

  // If this page has dashboard visuals, initialize them
  const hasGauge = document.querySelector('.gauge-svg');
  if(hasGauge){
    initGauges();
    initBattery();
    drawEnergyChart();

    // redraw on resize with debounce
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        initGauges(true);
        drawEnergyChart();
      }, 250);
    });
  }
});

/* ---------- Gauges (SVG semi-circles) ---------- */
function initGauges(){
  // For each .gauge-svg: read data-value (0-100) and animate stroke-dasharray & value text
  const gaugeSvgs = document.querySelectorAll('.gauge-svg');
  gaugeSvgs.forEach(svg => {
    const value = parseFloat(svg.dataset.value) || 0;
    const fill = svg.querySelector('.gauge-fill');
    const valueLabel = svg.querySelector('.gauge-value');
    if(!fill || !valueLabel) return;

    // animate using requestAnimationFrame for smoothness
    try {
      const total = typeof fill.getTotalLength === 'function' ? fill.getTotalLength() : 1;
      // ensure strokeDasharray is reset
      fill.style.strokeDasharray = `0 ${total}`;
      const target = Math.max(0, Math.min(100, value));
      const duration = 800; // ms
      let start = null;
      function step(ts){
        if(!start) start = ts;
        const elapsed = ts - start;
        const t = Math.min(1, elapsed / duration);
        const cur = Math.round(t * target);
        const dash = (cur/100) * total;
        fill.style.strokeDasharray = `${dash} ${Math.max(0,total - dash)}`;
        valueLabel.textContent = `${Math.round((cur + Number.EPSILON))} kW`;
        if(t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    } catch (e) {
      // fallback: set to value text only
      valueLabel.textContent = `${Math.round(value)} kW`;
    }
  });
}

/* ---------- Battery (sample dynamic values) ---------- */
function initBattery(){
  // sample numbers: percent and kWh
  const pct = 60; // sample percentage; you can change
  const capacity = 20; // kWh
  const kwh = (pct/100 * capacity).toFixed(1);
  const levelEl = document.getElementById('batteryLevel');
  const pctEl = document.getElementById('batteryPct');
  const kwhEl = document.getElementById('batteryKWh');

  // animate width
  levelEl.style.width = '0%';
  setTimeout(() => { levelEl.style.width = pct + '%'; }, 50);
  pctEl.textContent = pct + '%';
  kwhEl.textContent = `${kwh} kWh`;

  // color adjustments for low charge
  if(pct < 25){
    levelEl.style.background = 'linear-gradient(90deg,#ffb857,#ff6a6a)';
  }
}

/* ---------- Energy consumption chart (canvas) ---------- */
function drawEnergyChart(){
  const canvas = document.getElementById('energyChart');
  if(!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');

  // Resize canvas for device pixel ratio using layout size
  const DPR = window.devicePixelRatio || 1;
  // Use layout size so canvas matches actual rendered width
  const rect = canvas.getBoundingClientRect();
  const layoutW = Math.max(260, Math.floor(rect.width));
  const layoutH = Math.max(120, Math.floor(rect.height || 240));
  canvas.width = Math.floor(layoutW * DPR);
  canvas.height = Math.floor(layoutH * DPR);
  canvas.style.width = layoutW + 'px';
  canvas.style.height = layoutH + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // sample data (24-hour)
  const hours = Array.from({length:24}, (_,i)=>i);
  const data = hours.map(h => {
    // sample daily profile peak midday and evening
    const morning = Math.exp(-Math.pow((h-8)/3,2)) * 1.2;
    const midday = Math.exp(-Math.pow((h-13)/3,2)) * 2.6;
    const evening = Math.exp(-Math.pow((h-19)/2,2)) * 1.6;
    return Math.round((morning + midday + evening) * 10)/10 + Math.random()*0.2;
  });

  // chart area
  const margin = {top:20,left:36,right:18,bottom:28};
  const chartW = layoutW - margin.left - margin.right;
  const chartH = layoutH - margin.top - margin.bottom;

  // compute scales
  const maxVal = Math.max(...data) * 1.15;
  const x = i => margin.left + (i/(hours.length-1)) * chartW;
  const y = v => margin.top + chartH - (v/maxVal)*chartH;

  // background
  ctx.clearRect(0,0,layoutW,layoutH);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0,0,layoutW,layoutH);

  // gridlines
  ctx.strokeStyle = '#f1f7f8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for(let i=0;i<=4;i++){
    const yy = margin.top + (i/4)*chartH;
    ctx.moveTo(margin.left, yy);
    ctx.lineTo(margin.left + chartW, yy);
  }
  ctx.stroke();

  // axes labels
  ctx.fillStyle = '#6b7280';
  ctx.font = '11px system-ui, Arial';
  ctx.textAlign = 'right';
  ctx.fillText(`${maxVal.toFixed(1)} kW`, margin.left-8, margin.top+8);
  ctx.fillText('0 kW', margin.left-8, margin.top+chartH);

  // x ticks
  ctx.textAlign = 'center';
  for(let i=0;i<hours.length;i+=3){
    ctx.fillText(`${hours[i]}:00`, x(i), margin.top + chartH + 16);
  }

  // area gradient
  const grad = ctx.createLinearGradient(0, margin.top, 0, margin.top+chartH);
  grad.addColorStop(0, 'rgba(43,182,115,0.18)');
  grad.addColorStop(1, 'rgba(43,182,115,0.02)');

  // draw area shape
  ctx.beginPath();
  ctx.moveTo(x(0), y(data[0]));
  for(let i=1;i<data.length;i++) ctx.lineTo(x(i), y(data[i]));
  ctx.lineTo(margin.left + chartW, margin.top + chartH);
  ctx.lineTo(margin.left, margin.top + chartH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // draw line
  ctx.beginPath();
  ctx.moveTo(x(0), y(data[0]));
  for(let i=1;i<data.length;i++) ctx.lineTo(x(i), y(data[i]));
  ctx.strokeStyle = '#2bb673';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // draw dots
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2bb673';
  ctx.lineWidth = 1;
  for(let i=0;i<data.length;i++){
    ctx.beginPath();
    ctx.arc(x(i), y(data[i]), 3.4, 0, Math.PI*2);
    ctx.fill();
    ctx.stroke();
  }
}
