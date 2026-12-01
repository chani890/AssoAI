/**
 * Asso AI Landing Page - JavaScript
 */

document.addEventListener('DOMContentLoaded', () => {
    // Initialize all components
    initNavigation();
    initUseCaseTabs();
    initFAQ();
    initScrollAnimations();
    initSmoothScroll();
    initDashboardAnimation();
});

/**
 * Navigation - Scroll effects and mobile menu
 */
function initNavigation() {
    const nav = document.querySelector('.nav');
    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    const navLinks = document.querySelector('.nav-links');
    
    // Scroll effect
    let lastScroll = 0;
    
    window.addEventListener('scroll', () => {
        const currentScroll = window.pageYOffset;
        
        // Add/remove scrolled class
        if (currentScroll > 50) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }
        
        // Hide/show on scroll direction (optional)
        if (currentScroll > lastScroll && currentScroll > 500) {
            nav.style.transform = 'translateY(-100%)';
        } else {
            nav.style.transform = 'translateY(0)';
        }
        
        lastScroll = currentScroll;
    });
    
    // Mobile menu toggle
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenuBtn.classList.toggle('active');
            
            // Create mobile menu if doesn't exist
            let mobileNav = document.querySelector('.mobile-nav');
            
            if (!mobileNav) {
                mobileNav = document.createElement('div');
                mobileNav.className = 'mobile-nav';
                mobileNav.innerHTML = navLinks.innerHTML;
                
                // Add styles
                Object.assign(mobileNav.style, {
                    position: 'fixed',
                    top: '70px',
                    left: '0',
                    right: '0',
                    background: 'rgba(10, 10, 15, 0.98)',
                    backdropFilter: 'blur(20px)',
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                    transform: 'translateY(-100%)',
                    opacity: '0',
                    transition: 'all 0.3s ease',
                    zIndex: '999'
                });
                
                document.body.appendChild(mobileNav);
                
                // Add click handlers to close menu
                mobileNav.querySelectorAll('a').forEach(link => {
                    link.addEventListener('click', () => {
                        mobileNav.style.transform = 'translateY(-100%)';
                        mobileNav.style.opacity = '0';
                        mobileMenuBtn.classList.remove('active');
                    });
                });
            }
            
            // Toggle visibility
            if (mobileMenuBtn.classList.contains('active')) {
                mobileNav.style.transform = 'translateY(0)';
                mobileNav.style.opacity = '1';
            } else {
                mobileNav.style.transform = 'translateY(-100%)';
                mobileNav.style.opacity = '0';
            }
        });
    }
    
    // Active link highlighting
    const sections = document.querySelectorAll('section[id]');
    
    window.addEventListener('scroll', () => {
        const scrollPos = window.pageYOffset + 100;
        
        sections.forEach(section => {
            const top = section.offsetTop;
            const height = section.offsetHeight;
            const id = section.getAttribute('id');
            const link = document.querySelector(`.nav-links a[href="#${id}"]`);
            
            if (link) {
                if (scrollPos >= top && scrollPos < top + height) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            }
        });
    });
}

/**
 * Use Case Tabs
 */
function initUseCaseTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const useCases = document.querySelectorAll('.use-case');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.dataset.tab;
            
            // Update buttons
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Update content
            useCases.forEach(uc => {
                uc.classList.remove('active');
                if (uc.id === tabId) {
                    uc.classList.add('active');
                }
            });
        });
    });
}

/**
 * FAQ Accordion
 */
function initFAQ() {
    const faqItems = document.querySelectorAll('.faq-item');
    
    faqItems.forEach(item => {
        const question = item.querySelector('.faq-question');
        
        question.addEventListener('click', () => {
            // Close others (optional - comment out for multi-open)
            faqItems.forEach(other => {
                if (other !== item && other.classList.contains('active')) {
                    other.classList.remove('active');
                }
            });
            
            // Toggle current
            item.classList.toggle('active');
        });
    });
}

/**
 * Scroll Animations (Simple AOS alternative)
 */
function initScrollAnimations() {
    const observerOptions = {
        root: null,
        rootMargin: '0px 0px -50px 0px',
        threshold: 0.1
    };
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Get delay from data attribute
                const delay = entry.target.dataset.aosDelay || 0;
                
                setTimeout(() => {
                    entry.target.classList.add('aos-animate');
                }, delay);
                
                // Unobserve after animation (optional)
                // observer.unobserve(entry.target);
            }
        });
    }, observerOptions);
    
    // Observe all elements with data-aos
    document.querySelectorAll('[data-aos]').forEach(el => {
        observer.observe(el);
    });
    
    // Also animate elements that are already in view on load
    setTimeout(() => {
        document.querySelectorAll('[data-aos]').forEach(el => {
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight && rect.bottom > 0) {
                const delay = el.dataset.aosDelay || 0;
                setTimeout(() => {
                    el.classList.add('aos-animate');
                }, delay);
            }
        });
    }, 100);
}

/**
 * Smooth Scroll for anchor links
 */
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            
            if (targetId === '#') return;
            
            const target = document.querySelector(targetId);
            
            if (target) {
                const navHeight = document.querySelector('.nav').offsetHeight;
                const targetPosition = target.offsetTop - navHeight - 20;
                
                window.scrollTo({
                    top: targetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });
}

/**
 * Dashboard Preview Animation
 */
function initDashboardAnimation() {
    const dashboard = document.querySelector('.dashboard-preview');
    
    if (!dashboard) return;
    
    // Animate stat values
    const statValues = dashboard.querySelectorAll('.stat-value');
    
    const animateValue = (element, start, end, suffix = '', duration = 1500) => {
        const startTime = performance.now();
        
        const update = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            // Easing function (ease-out)
            const easeOut = 1 - Math.pow(1 - progress, 3);
            
            const current = Math.round(start + (end - start) * easeOut);
            element.textContent = current + suffix;
            
            if (progress < 1) {
                requestAnimationFrame(update);
            }
        };
        
        requestAnimationFrame(update);
    };
    
    // Intersection Observer for dashboard
    const dashboardObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Animate stats
                statValues.forEach(stat => {
                    const text = stat.textContent;
                    
                    if (text.includes('회')) {
                        animateValue(stat, 0, 12, '회');
                    } else if (text.includes('%')) {
                        animateValue(stat, 0, 67, '%');
                    } else if (text.includes('/')) {
                        // For fraction format like 8/15
                        setTimeout(() => {
                            stat.textContent = '8/15';
                        }, 1200);
                        stat.textContent = '0/15';
                    }
                });
                
                dashboardObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });
    
    dashboardObserver.observe(dashboard);
    
    // Progress bar animation
    const progressBars = document.querySelectorAll('.progress');
    
    const progressObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const width = entry.target.style.width;
                entry.target.style.width = '0';
                
                setTimeout(() => {
                    entry.target.style.width = width;
                }, 100);
                
                progressObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });
    
    progressBars.forEach(bar => progressObserver.observe(bar));
}

/**
 * Utility: Debounce function
 */
function debounce(func, wait = 20) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Parallax effect for floating shapes (optional - can be performance heavy)
 */
function initParallax() {
    const shapes = document.querySelectorAll('.shape');
    
    window.addEventListener('scroll', debounce(() => {
        const scrolled = window.pageYOffset;
        
        shapes.forEach((shape, index) => {
            const speed = 0.1 + (index * 0.05);
            shape.style.transform = `translateY(${scrolled * speed}px)`;
        });
    }, 10));
}

/**
 * Theme toggle (if needed in future)
 */
function initThemeToggle() {
    const toggle = document.querySelector('.theme-toggle');
    
    if (!toggle) return;
    
    toggle.addEventListener('click', () => {
        document.body.classList.toggle('light-theme');
        localStorage.setItem('theme', 
            document.body.classList.contains('light-theme') ? 'light' : 'dark'
        );
    });
    
    // Check saved preference
    if (localStorage.getItem('theme') === 'light') {
        document.body.classList.add('light-theme');
    }
}

/**
 * Console Easter Egg
 */
console.log('%c🎓 Asso AI', 'font-size: 24px; font-weight: bold; color: #10b981;');
console.log('%c학생자치 조직을 위한 AI 운영 OS', 'font-size: 14px; color: #94a3b8;');
console.log('%c문의: contact@assoai.kr', 'font-size: 12px; color: #64748b;');

