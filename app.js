'use strict';const $=id=>document.getElementById(id),API='https://bo.adena.co.id/attendance_api.php';const testPage = new URLSearchParams(location.search).get('mode') === 'owner-test';
const tokenKey = testPage ? 'adena_owner_token' : 'adena_token';
if (testPage && location.hash) {
  const launchToken = location.hash.slice(1);
  history.replaceState(null, '', location.pathname + location.search);
  if (/^[a-f0-9]{64}$/.test(launchToken)) sessionStorage.setItem(tokenKey, launchToken);
}
let token=sessionStorage.getItem(tokenKey)||'',stream=null,kind='',state=null,busy=false,gpsTimer=null,samples=[];const msg=t=>$('msg').textContent=t;let device=localStorage.getItem('adena_device');if(!device){device=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem('adena_device',device)}
async function api(action,body={}){const res=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,...body}),cache:'no-store',credentials:'omit'});const data=await res.json();if(!res.ok){if(res.status===401&&action!=='login'){token='';sessionStorage.removeItem(tokenKey);stop();$('app').hidden=true;$('login').hidden=false}throw Error(data.error||'Server tidak tersedia')}return data}
let attempt = 0;
const kindLabels = {
  in: 'Masuk', break_start: 'Mulai Istirahat', break_end: 'Selesai Istirahat', out: 'Pulang'
};
const kindButtons = {
  in: 'inButton', break_start: 'breakStartButton', break_end: 'breakEndButton', out: 'outButton'
};
function updateButtons() {
  for (const [eventKind, button] of Object.entries(kindButtons)) {
    $(button).disabled = busy || !state ||
      (!state.owner_test && !state.allowed_kinds?.includes(eventKind));
  }
}
function stop(){attempt++;clearTimeout(gpsTimer);gpsTimer=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('video').srcObject=null;$('video').hidden=true;$('submit').hidden=true;$('cancel').hidden=true;$('preview').hidden=true;samples=[];busy=false;$('cameraPlaceholder').hidden=false;$('gpsStatus').textContent='Belum diperiksa';$('gpsStatus').className='';$('gpsDetail').textContent='Aktifkan GPS';updateButtons()}
function render(s) {
  state = s;
  $('ownerTestBanner').hidden = !s.owner_test;
  $('login').hidden = true;
  $('app').hidden = false;
  $('name').textContent = s.person.name;
  $('branch').textContent = s.person.label;
  $('employeeCode').textContent = s.owner_test ? 'Sesi uji owner' : 'ID Pegawai: ' + s.person.code;
  $('profileInfo').textContent = s.person.name + ' · ' + s.person.code + ' · ' + s.person.label;
  $('today').textContent = s.date + ' · WIB';
  $('status').replaceChildren();
  for (const [eventKind, label] of Object.entries(kindLabels)) {
    const event = s.events.find(e => e.kind === eventKind);
    const d = document.createElement('div'), l = document.createElement('small'), v = document.createElement('strong');
    l.textContent = label;
    v.textContent = event ? event.recorded_at.slice(11, 16) : '—';
    d.append(l, v);
    $('status').append(d);
  }
  updateButtons();
  if (!s.location) msg('Lokasi cabang belum diatur. Kamera dan GPS tetap bisa diperiksa.');
  $('history').replaceChildren();
  for (const e of s.history) {
    const d = document.createElement('div');
    d.className = 'event';
    d.textContent = e.recorded_at + ' · ' + (kindLabels[e.kind] || e.kind) + ' · ' + e.status;
    $('history').append(d);
  }
}
$('loginForm').onsubmit=async e=>{e.preventDefault();msg('');const b=e.target.querySelector('button');b.disabled=true;try{const r=await api('login',{key:$('key').value.trim(),password:$('pw').value,device});token=r.token;sessionStorage.setItem(tokenKey,token);$('pw').value='';render(await api('state'))}catch(e){msg(e.message)}finally{b.disabled=false}};
async function startAttendance(selectedKind) {
  if (busy || !state || (!state.owner_test && !state.allowed_kinds?.includes(selectedKind))) return;
  const current = ++attempt;
  kind = selectedKind;
  busy = true;
  updateButtons();
  $('cancel').hidden = false;
  msg('Meminta izin lokasi dan kamera…');

  function fail(message) {
    if (current !== attempt) return;
    stop();
    msg(message);
  }

  if (!window.isSecureContext || window.top !== window.self ||
      !navigator.geolocation || !navigator.mediaDevices?.getUserMedia) {
    fail('Buka https://absen.adena.co.id langsung di Chrome atau Safari.');
    return;
  }

  let cameraReady = false;
  function updateProgress() {
    if (current !== attempt) return;
    const ready = samples.length >= 3;
    $('submit').hidden = !(cameraReady && ready && state.location);
    const action = kind === 'in' || kind === 'out' ? 'absen ' + kindLabels[kind].toLowerCase() : kindLabels[kind].toLowerCase();
    $('submit').textContent = 'Foto & ' + (state.owner_test ? 'uji ' : '') + action;
    if (!cameraReady) return;
    if (ready) {
      msg(state.location ? 'Kamera dan GPS siap.' :
        'Kamera dan GPS siap. Atur lokasi cabang di Backoffice untuk mengirim absen.');
    } else {
      msg('Mengumpulkan GPS (' + samples.length + '/3). Aktifkan lokasi akurat.');
    }
  }

  // Start both permission requests in the tap handler, before any await.
  try {
    const requestPosition = () => navigator.geolocation.getCurrentPosition(position => {
      if (current !== attempt) return;
      const {latitude: lat, longitude: lng, accuracy} = position.coords;
      const time = position.timestamp;
      $('gpsDetail').textContent = 'Akurasi ±' + Math.round(accuracy) + ' m';
      if (accuracy <= 0 || accuracy > 30) {
        samples = [];
        $('gpsStatus').textContent = 'Akurasi kurang';
      } else {
        if (!samples.length || time > samples[samples.length - 1].time) {
          samples = [...samples, {lat, lng, accuracy, time}]
            .filter(sample => Date.now() - sample.time < 120000).slice(-5);
        }
        $('gpsStatus').textContent = samples.length >= 3 ? 'GPS siap diperiksa server' :
          'Sampel GPS ' + samples.length + '/3';
      }
      updateProgress();
      gpsTimer = setTimeout(requestPosition, 1200);
    }, error => {
      if (error.code === 1) {
        fail('Izin lokasi ditolak. Izinkan Lokasi untuk situs ini dan aktifkan lokasi akurat pada HP, lalu coba lagi.');
      } else if (current === attempt) {
        $('gpsDetail').textContent = 'GPS belum tersedia. Coba di area terbuka.';
        gpsTimer = setTimeout(requestPosition, 1200);
      }
    }, {enableHighAccuracy: true, maximumAge: 0, timeout: 25000});
    requestPosition();

    const media = await navigator.mediaDevices.getUserMedia({
      video: {facingMode: {ideal: 'user'}, width: {ideal: 640}, height: {ideal: 480}},
      audio: false
    });
    if (current !== attempt) {
      media.getTracks().forEach(track => track.stop());
      return;
    }
    stream = media;
    const video = $('video');
    video.muted = true;
    video.srcObject = media;
    video.hidden = false;
    $('cameraPlaceholder').hidden = true;
    await video.play();
    cameraReady = true;
    updateProgress();
  } catch (error) {
    fail(error.name === 'NotAllowedError' || error.name === 'SecurityError'
      ? 'Izin kamera ditolak. Izinkan Kamera untuk situs ini di Chrome atau Safari, lalu coba lagi.'
      : 'Kamera atau lokasi tidak dapat dibuka: ' + error.message);
  }
}

$('cancel').onclick=()=>{stop();msg('Dibatalkan')};$('submit').onclick=async()=>{if(!stream||samples.length<3)return;$('submit').disabled=true;try{const v=$('video'),c=$('canvas');if(!v.videoWidth)throw Error('Kamera belum siap');const scale=Math.min(1,960/Math.max(v.videoWidth,v.videoHeight));c.width=Math.round(v.videoWidth*scale);c.height=Math.round(v.videoHeight*scale);c.getContext('2d').drawImage(v,0,0,c.width,c.height);const photo=c.toDataURL('image/jpeg',.78).split(',')[1];const recent=samples.filter(x=>Date.now()-x.time<120000);if(recent.length<3)throw Error('GPS kedaluwarsa, ulangi');const current=attempt;const {challenge}=await api('challenge');if(current!==attempt)return;const r=await api('submit',{challenge,kind,samples:recent,photo});stop();render(await api('state'));msg(r.test?'Uji absen berhasil. Kamera, GPS, dan radius lokasi lolos.':r.status==='review'?'Absen tersimpan, menunggu verifikasi.':'Absen berhasil tersimpan.')}catch(e){stop();msg(e.message)}finally{$('submit').disabled=false}};
$('logout').onclick=async()=>{stop();try{await api('logout')}catch{}token='';sessionStorage.removeItem(tokenKey);$('app').hidden=true;$('login').hidden=false;msg('')};window.addEventListener('pagehide',stop);if(testPage){$('loginForm').hidden=true;$('ownerTestHelp').hidden=false}if(token)api('state').then(render).catch(e=>msg(e.message));

for (const [eventKind, button] of Object.entries(kindButtons)) $(button).onclick = () => startAttendance(eventKind);
$('eye').onclick=()=>{const p=$('pw');p.type=p.type==='password'?'text':'password';$('eye').textContent=p.type==='password'?'Lihat':'Tutup'};for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{stop();for(const n of ['attendance','history','profile'])$(n+'Panel').hidden=n!==b.dataset.tab;for(const x of document.querySelectorAll('nav button'))x.classList.toggle('active',x===b)};
