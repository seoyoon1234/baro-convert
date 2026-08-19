# Baro Convert API

FFmpeg 기반 변환 서버입니다. 직접 다운로드 가능한 공개 미디어 URL과 파일 업로드를 MP3/MP4로 변환합니다.

## 로컬 실행

FFmpeg와 Node.js 22 이상이 필요합니다.

```bash
npm install
npm start
```

Docker 실행:

```bash
docker build -t baro-convert-api .
docker run --rm -p 8080:8080 -e ALLOWED_ORIGIN=https://seoyoon1234.github.io baro-convert-api
```

## API

- `POST /api/jobs/url`: JSON `{ "url", "format", "quality" }`
- `POST /api/jobs/upload`: multipart fields `file`, `format`, `quality`
- `GET /api/jobs/:id`: 작업 상태
- `GET /api/jobs/:id/download`: 결과 다운로드
- `GET /health`: 상태 확인

기본 제한은 500MB, 30분이며 결과 파일은 1시간 후 삭제됩니다. 운영 환경에서는 HTTPS, 요청 속도 제한, 작업 큐, 외부 스토리지와 모니터링을 추가하세요.
