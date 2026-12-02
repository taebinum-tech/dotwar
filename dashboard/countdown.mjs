    export function updateCountdown() {
      const now = new Date();
      const target = new Date(now);
      
      // 다가오는 토요일(6) 계산
      const dayOfWeek = now.getDay();
      let daysUntilSat = (6 - dayOfWeek + 7) % 7;
      target.setDate(now.getDate() + daysUntilSat);
      target.setHours(21, 0, 0, 0);

      // 이미 토요일 밤 9시가 지났다면 다음 주 토요일로 설정
      if (now >= target) {
        target.setDate(target.getDate() + 7);
      }

      const diff = target - now;
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / 1000 / 60) % 60);
      const s = Math.floor((diff / 1000) % 60);

      const pad = (n) => String(n).padStart(2, "0");
      document.getElementById("countdown").innerText = `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s`;
    }

