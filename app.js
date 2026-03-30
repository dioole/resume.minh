/**
 * App Controller — Navigation & Section Transitions
 * Handles keyboard, mouse wheel, and touch swipe navigation
 * with proper debouncing and mobile compatibility.
 */
class App {
    constructor() {
        this.navLinks = document.querySelectorAll('.nav-link');
        this.sections = document.querySelectorAll('.section');
        this.currentSection = 'hero';
        this.isTransitioning = false;
        this.transitionDuration = 350; // matches CSS transition

        this.bindEvents();
    }

    bindEvents() {
        // Nav link clicks
        this.navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = link.dataset.section;
                this.navigateTo(section);
            });
        });

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                e.preventDefault();
                this.navigateNext();
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                e.preventDefault();
                this.navigatePrev();
            }
        });

        // Mouse wheel navigation with debounce
        let accumulatedDelta = 0;
        let wheelTimer = null;
        const WHEEL_THRESHOLD = 50;

        document.addEventListener('wheel', (e) => {
            if (this.isTransitioning) return;

            // Check if the active section has scrollable content
            const activeSection = document.querySelector('.section.active');
            if (activeSection && this.isSectionScrollable(activeSection)) {
                const atTop = activeSection.scrollTop <= 0;
                const atBottom = activeSection.scrollTop + activeSection.clientHeight >= activeSection.scrollHeight - 2;

                // Allow natural scroll unless at boundaries
                if (e.deltaY > 0 && !atBottom) return;
                if (e.deltaY < 0 && !atTop) return;
            }

            accumulatedDelta += e.deltaY;

            clearTimeout(wheelTimer);
            wheelTimer = setTimeout(() => { accumulatedDelta = 0; }, 200);

            if (accumulatedDelta > WHEEL_THRESHOLD) {
                accumulatedDelta = 0;
                this.navigateNext();
            } else if (accumulatedDelta < -WHEEL_THRESHOLD) {
                accumulatedDelta = 0;
                this.navigatePrev();
            }
        }, { passive: true });

        // Touch swipe navigation with better gesture detection
        let touchStartY = 0;
        let touchStartX = 0;
        let touchStartTime = 0;
        let touchLocked = false;

        document.addEventListener('touchstart', (e) => {
            touchStartY = e.touches[0].clientY;
            touchStartX = e.touches[0].clientX;
            touchStartTime = Date.now();
            touchLocked = false;
        }, { passive: true });

        document.addEventListener('touchend', (e) => {
            if (this.isTransitioning || touchLocked) return;

            const touchEndY = e.changedTouches[0].clientY;
            const touchEndX = e.changedTouches[0].clientX;
            const diffY = touchStartY - touchEndY;
            const diffX = touchStartX - touchEndX;
            const elapsed = Date.now() - touchStartTime;

            // Only respond to vertical swipes (not horizontal)
            if (Math.abs(diffX) > Math.abs(diffY)) return;

            // Need minimum distance and maximum time for a swipe
            // Lower threshold for faster swipes
            const minDistance = elapsed < 300 ? 30 : 50;
            if (Math.abs(diffY) < minDistance) return;
            if (elapsed > 800) return; // too slow = not a swipe

            // Check if section is scrollable and not at boundary
            const activeSection = document.querySelector('.section.active');
            if (activeSection && this.isSectionScrollable(activeSection)) {
                const atTop = activeSection.scrollTop <= 1;
                const atBottom = activeSection.scrollTop + activeSection.clientHeight >= activeSection.scrollHeight - 2;

                if (diffY > 0 && !atBottom) return;
                if (diffY < 0 && !atTop) return;
            }

            touchLocked = true;

            if (diffY > 0) {
                this.navigateNext();
            } else {
                this.navigatePrev();
            }
        }, { passive: true });

        // Handle orientation change
        window.addEventListener('orientationchange', () => {
            // Small delay to let the browser settle
            setTimeout(() => {
                this.handleResize();
            }, 200);
        });

        // Handle resize
        window.addEventListener('resize', () => {
            this.handleResize();
        });
    }

    isSectionScrollable(section) {
        return section.scrollHeight > section.clientHeight + 10;
    }

    handleResize() {
        // Scroll active section back to top on resize to prevent layout issues
        const activeSection = document.querySelector('.section.active');
        if (activeSection) {
            activeSection.scrollTop = 0;
        }
    }

    navigateNext() {
        const sectionIds = Array.from(this.sections).map(s => s.id);
        const currentIndex = sectionIds.indexOf(this.currentSection);
        const next = sectionIds[Math.min(currentIndex + 1, sectionIds.length - 1)];
        this.navigateTo(next);
    }

    navigatePrev() {
        const sectionIds = Array.from(this.sections).map(s => s.id);
        const currentIndex = sectionIds.indexOf(this.currentSection);
        const prev = sectionIds[Math.max(currentIndex - 1, 0)];
        this.navigateTo(prev);
    }

    navigateTo(sectionId) {
        if (sectionId === this.currentSection) return;
        if (this.isTransitioning) return;

        this.isTransitioning = true;
        this.currentSection = sectionId;

        // Reset scroll position of all sections
        this.sections.forEach(s => {
            s.scrollTop = 0;
        });

        // Update sections
        this.sections.forEach(s => {
            s.classList.toggle('active', s.id === sectionId);
        });

        // Update nav
        this.navLinks.forEach(link => {
            link.classList.toggle('active', link.dataset.section === sectionId);
        });

        // Unlock after transition
        setTimeout(() => {
            this.isTransitioning = false;
        }, this.transitionDuration);
    }
}

// Initialize on DOM ready
window.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});
