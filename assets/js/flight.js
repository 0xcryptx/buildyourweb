(() => {
  const flight = document.querySelector('.flight');
  const get = selector => flight.querySelector(selector);
  const sky = get('.sky'), intro = get('.intro'), plane = get('.flight-path');
  const far = get('.far'), near = get('.near'), cue = get('.scroll-cue');
  const demo = get('.demo'), device = get('.device'), profile = get('.profile');
  const website = get('.website'), caption = get('.caption');
  const staticView = matchMedia('(prefers-reduced-motion: reduce), (max-height: 510px)');
  const touch = matchMedia('(pointer: coarse)');
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = value => {
    const x = clamp(value);
    return x*x*(3-2*x);
  };
  let manual, frame, distance, start, progress, previousTime, visible = true;

  function render(p) {
    const leave = smooth(p/.33), enter = smooth((p-.14)/.33);
    const expand = smooth((p-.47)/.43);
    intro.style.transform = 'translate3d(0,'+(-38*leave)+'%,0) scale('+(1-leave*.22)+')';
    intro.style.opacity = 1-leave;
    if (intro.inert !== (leave > .95)) intro.inert = leave > .95;
    plane.style.transform = 'translate3d('+leave*180+'%,'+(-leave*180)+'%,0)';
    far.style.transform = 'translate3d(0,'+(p*25)+'%,0)';
    near.style.transform = 'translate3d(0,'+(Math.sin(p*Math.PI)*48+14*p)+'%,0)';
    cue.style.visibility = p>.06 ? 'hidden' : '';
    demo.style.opacity = enter;
    device.style.transform = 'translate3d(0,'+(170*(1-enter))+'%,0) rotateX('+(45*(1-enter))+'deg) rotateZ('+(-10*(1-expand))+'deg)';
    // Both surfaces keep their natural size throughout the transition.
    const turn = smooth(expand * 1.25);
    profile.style.transform = 'translate3d(-50%,-50%,0) rotateY('+(-180*turn)+'deg)';
    profile.style.opacity = turn < .5 ? 1 : 0;
    website.style.transform = 'rotateY('+(180*(1-turn))+'deg) scale('+(.8+.2*expand)+')';
    website.style.opacity = turn < .5 ? 0 : 1;
    caption.style.opacity = smooth((p-.78)*5);
  }
  function schedule() {
    if (!frame && visible && !staticView.matches) frame = requestAnimationFrame(draw);
  }
  // On touch browsers without native scroll timelines, move the whole
  // scene with the page. Only the artwork inside it uses eased progress.
  function positionScene(p) {
    if (manual) sky.style.transform = 'translate3d(0,'+(p*distance)+'px,0)';
  }
  function draw(time) {
    frame = 0;
    if (staticView.matches) return;
    const target = clamp((window.scrollY-start)/distance);
    positionScene(target);
    if (target === progress) return;
    // Ease only the artwork, with the same response at 60 and 120 Hz.
    const dt = Math.min(34, Math.max(1, time-previousTime));
    previousTime = time;
    if (touch.matches && Math.abs(target-progress)>.0005) {
      progress += (target-progress)*(1-Math.exp(-dt/38));
      schedule();
    } else progress = target;
    render(progress);
  }
  function measure() {
    manual = getComputedStyle(sky).getPropertyValue('--follow').trim() === 'manual';
    if (!manual) sky.style.removeProperty('transform');
    start = flight.offsetTop;
    distance = Math.max(1, flight.offsetHeight-sky.offsetHeight);
    progress = staticView.matches ? 0 : clamp((window.scrollY-start)/distance);
    previousTime = performance.now();
    positionScene(progress);
    render(progress);
  }
  // The browser toolbar can resize the visual viewport during a swipe.
  // Recalculate only when the actual scene changes size.
  const observer = new ResizeObserver(measure);
  observer.observe(flight);
  observer.observe(sky);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    flight.classList.toggle('active',visible);
    if (visible) measure();
  }, {rootMargin:'120px'}).observe(flight);
  addEventListener('scroll', schedule, {passive:true});
  addEventListener('pageshow', measure);
  staticView.addEventListener('change',measure);
  measure();
})();
