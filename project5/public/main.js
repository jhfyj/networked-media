// all of our code *should* go inside of the window.onload
window.onload = () => {
	// get element by id
	// retrieves a SINGLE js element using an id
	let photoInput = document.getElementById('photo-input');
	let plus = document.getElementById('plus');

	photoInput.addEventListener('change', (e) => {
		let photo = photoInput.files[0];
		plus.src = URL.createObjectURL(photo);
		plus.classList.add('picked');
		plus.classList.remove('hidden');
	});
};
