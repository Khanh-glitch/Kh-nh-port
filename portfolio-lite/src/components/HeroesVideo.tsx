/** Owner-supplied gameplay capture; no game code is loaded by visitors. */
export default function HeroesVideo() {
  return <div className="heroes-film" aria-label="Video Heroes Assemble">
    <div className="heroes-film-head mono"><span><span className="text-c1">●</span> HEROES ASSEMBLE · GAMEPLAY</span></div>
    <video controls playsInline preload="none" poster="../portfolio/heroes-gameplay-v2.webp" aria-label="Video gameplay Heroes Assemble">
      <source src="../portfolio/heroes-gameplay-v2.mp4" type="video/mp4" />
      Trình duyệt không hỗ trợ video. <a href="../portfolio/heroes-gameplay-v2.mp4">Mở video gameplay</a>.
    </video>
    <p className="heroes-film-note">Video gameplay do tác giả cung cấp.</p>
  </div>;
}
