-- ============================================================
-- 0046_product_media_video.sql — tratamento de vídeo no envio de mídia do
-- produto (mesmo modelo de `media` do catálogo: 0012 web_path, thumb_path,
-- width/height e 0071 has_audio).
--
--   * `web_path`  — cópia leve (H.264, até 1080p) que o player usa; nulo = o
--                   próprio original toca.
--   * `thumb_path` — miniatura (WebP) do vídeo para a grade da galeria.
--   * `width`/`height` — dimensões do vídeo.
--   * `has_audio` — o que o ARQUIVO enviado ficou sendo: true/false quando se
--                   sabe, nulo quando não dá para afirmar.
--
-- Aditiva: só `add column if not exists`. Linhas existentes ficam com nulos
-- (vídeos antigos continuam tocando pelo original, sem miniatura).
-- ============================================================

alter table store_product_media
  add column if not exists web_path text,
  add column if not exists thumb_path text,
  add column if not exists width integer,
  add column if not exists height integer,
  add column if not exists has_audio boolean;
