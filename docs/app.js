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
document.querySelector('#converter').onsubmit = async event => {
  event.preventDefault();
  try { const parsed = new URL(url.value); if (!/^https?:$/.test(parsed.protocol)) throw 0; }
  catch { error.textContent = 'http:// 또는 https://로 시작하는 올바른 링크를 입력해주세요.'; field.classList.add('has-error'); return; }
  error.textContent = ''; field.classList.remove('has-error');
  if (!window.BARO_API_URL) { error.textContent = '변환 서버 주소가 아직 설정되지 않았습니다.'; return; }
  convert.hidden = true; progress.hidden = false; done.hidden = true;
  try {
    const selected = quality.value.replace(/[^0-9]/g, '') || (format === 'mp4' ? '1080' : '192');
    const response = await fetch(`${window.BARO_API_URL}/api/jobs/url`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: url.value, format, quality: selected }) });
    const created = await response.json();
    if (!response.ok) throw new Error(created.error || '변환 요청에 실패했습니다.');
    let value = 15;
    while (true) {
      await new Promise(resolve => setTimeout(resolve, 1200));
      const statusResponse = await fetch(`${window.BARO_API_URL}/api/jobs/${created.jobId}`);
      const job = await statusResponse.json();
      if (!statusResponse.ok || job.status === 'failed') throw new Error(job.error || '변환에 실패했습니다.');
      value = job.status === 'downloading' ? Math.min(value + 4, 45) : Math.min(value + 7, 92);
      document.querySelector('#percent').textContent = value + '%'; document.querySelector('#bar').style.width = value + '%';
      if (job.status === 'done') { progress.hidden = true; done.hidden = false; document.querySelector('#filename').textContent = `converted.${format} · ${quality.value}`; document.querySelector('#download').onclick = () => location.href = `${window.BARO_API_URL}${job.downloadUrl}`; break; }
    }
  } catch (problem) { progress.hidden = true; convert.hidden = false; error.textContent = problem.message; }
};
