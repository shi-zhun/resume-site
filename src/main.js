import './style.css';

// ---------- 复制邮箱（Hero chip 与联系我区块各一个入口） ----------
async function copyText(text, btn) {
  const original = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = '已复制 ✓';
  } catch {
    btn.textContent = text;
  }
  setTimeout(() => {
    btn.textContent = original;
  }, 1800);
}

const emailChip = document.getElementById('copy-email');
if (emailChip) {
  emailChip.addEventListener('click', () => copyText(emailChip.dataset.email || emailChip.textContent.trim(), emailChip));
}

const emailBtn = document.getElementById('copy-email-2');
if (emailBtn) {
  emailBtn.addEventListener('click', () => {
    const p = emailBtn.closest('.contact-card')?.querySelector('p');
    if (p) copyText(p.textContent.trim(), emailBtn);
  });
}

// ---------- 滚动入场动画（尊重 prefers-reduced-motion 时 CSS 直接显示） ----------
function initReveal() {
  const targets = document.querySelectorAll('.section, .project-card, .card');
  targets.forEach((el) => el.classList.add('reveal'));
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.08 },
  );
  els.forEach((el) => io.observe(el));
}

// ---------- 卡片聚光灯（与产品前端快捷卡同一手感） ----------
document.querySelectorAll('.card, .project-card').forEach((el) => {
  el.addEventListener('mousemove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
  });
});

initReveal();
