import content from 'ship/content';
// Facts are embedded verbatim from the mandatory prepared content branch.
export const portfolio = content;
export const media = {
 portrait:{src:'portfolio/portrait_from_cv.webp',credit:'Ảnh gốc từ CV / Original CV portrait'},
 'que-qua-quao':{src:'portfolio/que_qua_quao.png',position:'50% 42%',color:'#e9ddd6',credit:'Artwork gốc do Khánh cung cấp / Owner-supplied artwork'},
 'mot-chut-yeu-thuong-3':{src:'../stage/mcyt-crew-stage.jpg',position:'50% 48%',color:'#463d66',credit:'Ảnh cùng ê-kíp / Crew photograph'},
 'neu-ngay-mai':{src:'portfolio/neu_ngay_mai.jpg',color:'#465c51',credit:'Artwork: vess · Hồ Đá Chà Gươm · Spotify'},
 'china-town':{src:'portfolio/china_town.png',position:'50% 45%',color:'#a74b37',credit:'TRAVEL.png nguyên bản / Original owner artwork'},
 mathpath:{src:'portfolio/mathpath.png',color:'#24554b',credit:'Living Board · Ảnh sản phẩm do Khánh cung cấp'},
 'apex-chaos':{src:'portfolio/apex_chaos_historical.webp',position:'30% 50%',color:'#8b5e32',credit:'Ảnh bản lịch sử / Historical build artwork'},
 'live-performance':{src:'portfolio/live_performance_NHP_0440.webp',position:'50% 35%',color:'#474250',credit:'NHP_0440 · Ảnh biểu diễn gốc / Original performance photograph'},
 'prompt-to-play-vnggames':{src:'portfolio/prompt-to-play-vnggames.webp',position:'65% 50%',color:'#1b6d8f',credit:'CoravaMaris underwater_web_bg.png nguyên bản / Original game art'},
};
// Owner-supplied personal profiles. Keep the Que Quá Quao project account in
// cockpit_content.json and the work dossier; it is not the owner's personal TikTok.
// Discord remains unconfirmed and is deliberately unavailable.
export const social={...content.social,linkedin:'https://www.linkedin.com/in/quockhanh-le/',facebook:'https://www.facebook.com/menisrealforeverbae',instagram:'https://www.instagram.com/menisrealforeverbae/',tiktok:'https://www.tiktok.com/@menisrealforeverbae',discord:null};
export const statuses={
 active_channel:['Kênh đang hoạt động','Active channel'],playable_demo:['Chơi được ngay','Playable now'],
 completed_event:['Đã diễn ra','Completed'],release_candidate_not_commercially_verified:['Sản phẩm thử nghiệm','Working build'],
 completed_course_project:['Dự án sản xuất','Production project'],published_music:['Đã phát hành','Published release'],
 active_development:['Đang phát triển','In development'],active_rebuild:['Sản phẩm vận hành','Active build'],
 published_platform_reel:['Đã đăng bản reel','Published reel'],photo_documented:['Tư liệu ảnh gốc','Original photographs'],
 completed_student_experiment:['Thử nghiệm đã thực hiện','Completed experiment'],completed_editing_work:['Tác phẩm biên tập','Completed editing work'],
 source_link_available:['Có bản gốc để nghe','Original available'],thesis_working_draft:['Khóa luận đang triển khai','Thesis working draft'],
 owner_reported_case:['Gia sư 1:1','One-to-one tutoring'],
 completed_internship:['Thực tập sản xuất','Production internship'],
 contest_entry:['Top 26 · Game jam 24h','Top 26 · 24h Game Jam'],
};
