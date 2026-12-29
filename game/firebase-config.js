"use strict";
// 구글 로그인과 클라우드 저장에 쓰는 파이어베이스 프로젝트. null 이면 게임에 '계정' 메뉴가 나오지 않는다.
// 파이어베이스 콘솔 > 프로젝트 설정 > 내 앱(웹) 에 나오는 firebaseConfig 를 그대로 붙여 넣는다. 순서는 game/README.md '구글 로그인'.
// 이 값은 비밀이 아니다. 어느 프로젝트인지 알려 줄 뿐이고, 기록은 firebase/firestore.rules 가 지킨다.
const FIREBASE = {
  apiKey: 'AIzaSyB4Jkg2qypOCteX0vp85CVLDeFsaf4oP6o',
  authDomain: 'crimson-reaper.firebaseapp.com',
  projectId: 'crimson-reaper',
  storageBucket: 'crimson-reaper.firebasestorage.app',
  messagingSenderId: '675005682472',
  appId: '1:675005682472:web:812abd99fb642a6b0e361d',
};
