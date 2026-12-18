document.addEventListener('click', event => {
	const thumbnail = event.target.closest('[data-product-thumbnail]');
	if (!thumbnail) return;

	const mainImage = document.getElementById('product-main-image');
	if (!mainImage) return;

	mainImage.src = thumbnail.dataset.imageSrc;
	mainImage.alt = thumbnail.dataset.imageAlt;

	document.querySelectorAll('[data-product-thumbnail]').forEach(button => {
		const isActive = button === thumbnail;
		button.classList.toggle('is-active', isActive);
		button.setAttribute('aria-pressed', String(isActive));
	});
});
