"use client";

import { FormEvent, useEffect, useState } from "react";

type Format = "mp3" | "mp4";

const audioQualities = ["128 kbps", "192 kbps", "320 kbps"];
const videoQualities = ["720p", "1080p", "원본 화질"];

export default function Home() {
  const [url, setUrl] = useState("");
  const [format, setFormat] = useState<Format>("mp3");
  const [quality, setQuality] = useState("320 kbps");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"idle" | "working" | "done">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (status !== "working") return;
    const timer = window.setInterval(() => {
      setProgress((value) => {
        const next = Math.min(value + Math.ceil(Math.random() * 15), 100);
        if (next === 100) {
          window.clearInterval(timer);
          setStatus("done");
        }
        return next;
      });
    }, 360);
    return () => window.clearInterval(timer);
  }, [status]);

  function changeFormat(next: Format) {
    setFormat(next);
    setQuality(next === "mp3" ? "320 kbps" : "1080p");
    setStatus("idle");
    setProgress(0);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) throw new Error();
      setError("");
      setProgress(8);
      setStatus("working");
    } catch {
      setError("http:// 또는 https://로 시작하는 올바른 링크를 입력해주세요.");
    }
  }

  const qualities = format === "mp3" ? audioQualities : videoQualities;

  return (
    <main>
      <nav className="nav" aria-label="주요 메뉴">
        <a className="brand" href="#top" aria-label="바로변환 홈">
          <span className="brand-mark"><i /><i /><i /></span>
          바로변환
        </a>
        <div className="nav-links">
          <a href="#how">이용 방법</a>
          <a href="#faq">자주 묻는 질문</a>
        </div>
        <span className="badge"><span /> 브라우저에서 안전하게</span>
      </nav>

      <section className="hero" id="top">
        <div className="eyebrow"><span>●</span> 빠르고 간편한 미디어 변환</div>
        <h1>링크 하나로,<br /><em>원하는 파일 완성.</em></h1>
        <p className="lead">내가 소유하거나 사용 권한이 있는 미디어 링크를<br className="desktop-break" /> MP3 또는 MP4로 간편하게 변환하세요.</p>

        <form className="converter" onSubmit={submit} noValidate>
          <label htmlFor="media-url">미디어 링크</label>
          <div className={`url-field ${error ? "has-error" : ""}`}>
            <span className="link-icon">↗</span>
            <input id="media-url" type="url" value={url} onChange={(event) => { setUrl(event.target.value); setError(""); }} placeholder="https://example.com/media.mp4" aria-describedby="url-help" />
            {url && <button type="button" className="clear" onClick={() => setUrl("")} aria-label="링크 지우기">×</button>}
          </div>
          <p className="field-note" id="url-help">직접 다운로드가 허용된 공개 미디어 URL을 사용해주세요.</p>
          {error && <p className="error" role="alert">{error}</p>}

          <div className="options-row">
            <fieldset>
              <legend>파일 형식</legend>
              <div className="segment">
                <button type="button" className={format === "mp3" ? "active" : ""} onClick={() => changeFormat("mp3")}><b>♫</b> MP3 <small>오디오</small></button>
                <button type="button" className={format === "mp4" ? "active" : ""} onClick={() => changeFormat("mp4")}><b>▶</b> MP4 <small>비디오</small></button>
              </div>
            </fieldset>
            <label className="quality">품질
              <select value={quality} onChange={(event) => setQuality(event.target.value)}>
                {qualities.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>

          {status === "idle" && <button className="convert" type="submit"><span>변환 시작</span><b>→</b></button>}
          {status === "working" && <div className="progress-card" aria-live="polite">
            <div><span>미디어를 변환하고 있어요</span><strong>{progress}%</strong></div>
            <div className="track"><i style={{ width: `${progress}%` }} /></div>
            <small>창을 닫지 말고 잠시만 기다려주세요.</small>
          </div>}
          {status === "done" && <div className="done-card" aria-live="polite">
            <div className="done-icon">✓</div>
            <div><strong>변환이 완료됐어요</strong><span>sample-media.{format} · {quality}</span></div>
            <button type="button" onClick={() => { setStatus("idle"); setProgress(0); }}>다운로드</button>
          </div>}
        </form>

        <div className="trust-row">
          <span>✓ 회원가입 없음</span><span>✓ 변환 후 자동 삭제</span><span>✓ 모바일 지원</span>
        </div>
      </section>

      <section className="steps" id="how">
        <p className="section-kicker">HOW IT WORKS</p>
        <h2>세 단계면 충분해요</h2>
        <div className="step-grid">
          <article><span>01</span><div className="step-icon">↗</div><h3>링크 붙여넣기</h3><p>변환할 미디어의 직접 링크를 입력하세요.</p></article>
          <article><span>02</span><div className="step-icon">⌁</div><h3>형식과 품질 선택</h3><p>MP3 또는 MP4와 원하는 품질을 고르세요.</p></article>
          <article><span>03</span><div className="step-icon">↓</div><h3>파일 다운로드</h3><p>변환이 끝나면 기기에 바로 저장하세요.</p></article>
        </div>
      </section>

      <section className="notice" id="faq">
        <div><span>i</span><p><strong>권리가 있는 콘텐츠만 이용해주세요.</strong> 이 서비스는 본인이 소유하거나 다운로드·변환 허가를 받은 미디어를 위한 도구입니다.</p></div>
      </section>
      <footer><a className="brand" href="#top"><span className="brand-mark"><i /><i /><i /></span>바로변환</a><p>© 2026 Baro Convert. 간단하고 안전한 미디어 변환.</p></footer>
    </main>
  );
}
