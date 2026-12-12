/* 페이지와 서비스 워커가 함께 쓰는 공통 코드 (API 키 불필요: Open-Meteo) */
(function (g) {
  const LOC = { name: '분당', lat: 37.3827, lon: 127.1189 };

  const forecastUrl =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${LOC.lat}&longitude=${LOC.lon}` +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,is_day' +
    '&hourly=temperature_2m,precipitation_probability,weather_code,is_day' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&wind_speed_unit=ms&timezone=Asia%2FSeoul&forecast_days=7';

  const airUrl =
    'https://air-quality-api.open-meteo.com/v1/air-quality' +
    `?latitude=${LOC.lat}&longitude=${LOC.lon}` +
    '&current=pm10,pm2_5&timezone=Asia%2FSeoul';

  // 지금 시각 이후의 시간별 인덱스
  function hourIndex(w) {
    const now = w.current.time.slice(0, 13);
    return w.hourly.time.findIndex((t) => t.slice(0, 13) >= now);
  }

  // 알림 대상 계산: [{ type, title, body }]
  function computeAlerts(w, air, threshold) {
    const out = [];
    if (!w || !w.current || !w.hourly) return out;

    const i = hourIndex(w);
    if (i >= 0) {
      const probs = w.hourly.precipitation_probability.slice(i, i + 4);
      const max = Math.max(...probs.filter((v) => v != null), 0);
      if (max >= threshold) {
        const first = probs.findIndex((v) => v >= threshold);
        const when = first <= 0 ? '지금부터' : `${first}시간 뒤부터`;
        out.push({
          type: 'rain',
          title: '우산 챙기세요',
          body: `${when} 3시간 안에 강수 확률 ${max}%예요.`,
        });
      }
    }

    const feels = w.current.apparent_temperature;
    if (feels <= -5) {
      out.push({ type: 'cold', title: '한파 주의', body: `체감온도 ${Math.round(feels)}°예요. 따뜻하게 입으세요.` });
    } else if (feels >= 33) {
      out.push({ type: 'heat', title: '무더위 주의', body: `체감온도 ${Math.round(feels)}°예요. 물을 자주 마시세요.` });
    }

    const pm25 = air && air.current ? air.current.pm2_5 : null;
    if (pm25 != null && pm25 >= 36) {
      out.push({ type: 'dust', title: '초미세먼지 나쁨', body: `초미세먼지 ${Math.round(pm25)}µg/m³예요. 마스크를 챙기세요.` });
    }
    return out;
  }

  g.BW = { LOC, forecastUrl, airUrl, hourIndex, computeAlerts };
})(typeof self !== 'undefined' ? self : this);
