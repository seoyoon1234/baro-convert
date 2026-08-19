const url = document.querySelector('#media-url');
const field = document.querySelector('#url-field');
const error = document.querySelector('#error');
const quality = document.querySelector('#quality');
const convert = document.querySelector('#convert');
const progress = document.querySelector('#progress');
const done = document.querySelector('#done');
let format = 'mp3';

document.querySelector('#clear').onclick = () => { url.value = ''; url.focus(); };
document.querySelectorAll('[data-format]').forEach(button => button.onclick = () => {
  document.querySelectorAll('[data-format]').forEach(item => item.classList.remove('active'));
  button.classList.add('active'); format = button.dataset.format;
  quality.innerHTML = format === 'mp3' ? '<option>128 kbps</option><option>192 kbps</option><option selected>320 kbps</option>' : '<option>720p</option><option selected>1080p</option><option>원본 화질</option>';
  progress.hidden = true; done.hidden = true; convert.hidden = false;
});
document.querySelector('#converter').onsubmit = event => {
  event.preventDefault();
  try { const parsed = new URL(url.value); if (!/^https?:$/.test(parsed.protocol)) throw 0; }
  catch { error.textContent = 'http:// 또는 https://로 시작하는 올바른 링크를 입력해주세요.'; field.classList.add('has-error'); return; }
  error.textContent = ''; field.classList.remove('has-error'); convert.hidden = true; progress.hidden = false; done.hidden = true;
  let value = 8; const timer = setInterval(() => { value = Math.min(100, value + Math.ceil(Math.random() * 15)); document.querySelector('#percent').textContent = value + '%'; document.querySelector('#bar').style.width = value + '%'; if (value === 100) { clearInterval(timer); progress.hidden = true; done.hidden = false; document.querySelector('#filename').textContent = `sample-media.${format} · ${quality.value}`; } }, 360);
};
document.querySelector('#download').onclick = () => alert('현재 GitHub Pages 버전은 화면 프로토타입입니다. 실제 변환에는 별도 서버 연결이 필요합니다.');
