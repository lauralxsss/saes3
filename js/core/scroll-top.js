// ==========================================
// BOUTON RETOUR EN HAUT
// ==========================================
function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function injectScrollTopButton() {
    if (document.getElementById('scrollTopBtn')) return;

    const buttonHTML = `
        <button id="scrollTopBtn" onclick="scrollToTop()" title="Remonter en haut">
            <img src="https://biggbde.fr/assets/svg/angle-up-svgrepo-com.svg" alt="Angled Up Arrow SVG ; AUTHOR: FortAwesome" class="scroll-icon" />
        </button>
    `;

    const target = document.querySelector('footer.app-footer') || document.querySelector('footer') || document.body;
    target.insertAdjacentHTML('beforeend', buttonHTML);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectScrollTopButton);
} else {
    injectScrollTopButton();
}
