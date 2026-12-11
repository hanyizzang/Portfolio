export function mountProjectMotion(root) {
  if (!('IntersectionObserver' in window)) return null;
  const reveal = new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.removeAttribute('data-motion-pending');
      target.setAttribute('data-motion-revealed', '');
      observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -56px' });
  for (const element of root.querySelectorAll('[data-project-reveal]')) {
    // 이미 보이는 요소는 그대로 둬서 상세 진입과 브라우저 뒤로 가기를 방해하지 않는다.
    if (element.getBoundingClientRect().top < window.innerHeight) continue;
    element.setAttribute('data-motion-pending', '');
    reveal.observe(element);
  }

  const visibility = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      target.toggleAttribute('data-in-view', isIntersecting);
    }
  });
  const preload = new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      const images = [...target.querySelectorAll('img')];
      for (const image of images) image.loading = 'eager';
      Promise.allSettled(images.map((image) => image.decode())).then(() => {
        if (target.isConnected) target.setAttribute('data-loop-ready', '');
      });
    }
  }, { rootMargin: '100% 0px' });
  for (const row of root.querySelectorAll('.project-marquee')) {
    const original = row.querySelector('.project-marquee-set');
    const copy = original.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.classList.add('project-marquee-copy');
    original.after(copy);

    preload.observe(row);
    visibility.observe(row);
  }

  return () => {
    reveal.disconnect();
    preload.disconnect();
    visibility.disconnect();
  };
}
