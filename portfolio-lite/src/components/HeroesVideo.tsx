/** A recorded round of the earlier demo; no game code is loaded by visitors. */
export default function HeroesVideo() {
  return <div className="heroes-film" aria-label="Video Heroes Assemble">
    <div className="heroes-film-head mono"><span><span className="text-c1">●</span> HEROES ASSEMBLE · GAMEPLAY</span></div>
    <video controls playsInline preload="none" poster="../portfolio/heroes-preview.webp" aria-label="Video gameplay Heroes Assemble, không có âm thanh">
      <source src="../portfolio/heroes-1v1-preview.mp4" type="video/mp4" />
      <source src="../portfolio/heroes-1v1-preview.webm" type="video/webm" />
      Trình duyệt không hỗ trợ video. <a href="../portfolio/heroes-1v1-preview.mp4">Mở video gameplay</a>.
    </video>
    <p className="heroes-film-note">Demo cũ: một hiệp 1v1, ghi bằng thao tác tự động · không âm thanh.</p>
  </div>;
}
