'use strict';

(function publish(root) {
  const seasons = [
    {bearing:-.78, elevation:.76, color:0xffe4bf, power:2.12},
    {bearing:-.87, elevation:.86, color:0xffdfb0, power:2.26},
    {bearing:-1.03, elevation:.60, color:0xffcf95, power:2.20},
    {bearing:-.94, elevation:.56, color:0xffe7cd, power:1.80},
  ];

  function sample(seconds, season) {
    const base = seasons[season];
    const drift = Math.sin(seconds / 26);
    const cloud = .5 + .5 * Math.sin(seconds / 8 - .5);
    const bearing = base.bearing + drift * .105;
    const elevation = base.elevation + drift * .05;
    const radius = 95;
    return {
      position: [
        radius * Math.sin(bearing) * Math.cos(elevation),
        radius * Math.sin(elevation),
        radius * Math.cos(bearing) * Math.cos(elevation),
      ],
      color: base.color,
      power: base.power * (.95 + cloud * .10),
    };
  }

  if (typeof module === 'object' && module.exports) module.exports = {sample};
  else root.gardenDaylight = {sample};
})(typeof window === 'object' ? window : null);
