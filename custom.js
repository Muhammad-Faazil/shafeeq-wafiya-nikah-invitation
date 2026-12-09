/**
 * Timeless Grace - Custom Scripts
 * Interactive features:
 * 1. Envelope Opening & Background Music (autoplay-safe on user interaction)
 * 2. Hero Video Autoplay & Intro Observer
 * 3. Wedding Date Scroll Entrance (27 December 2026)
 * 4. Flip Countdown Timer (2026-12-27T11:30:00+05:30)
 * 5. Smooth Scroll Cue
 * 6. Wedding Timeline Scroll-Synchronised Flower Animation
 */

/* ============================================================
   1. ENVELOPE OPENING & BACKGROUND MUSIC
   ============================================================ */
(function () {
    "use strict";
    var overlay = document.getElementById("weiOverlay");
    var tapWrap = document.getElementById("weiTapWrap");
    var videoWrap = document.getElementById("weiVideoWrap");
    var envVideo = document.getElementById("weiVideo");
    var audio = document.getElementById("weiAudio");
    var audioBtn = document.getElementById("weiAudioBtn");
    var iconPause = document.getElementById("weiIconPause");
    var iconPlay = document.getElementById("weiIconPlay");
    var opened = false;
    var videoShown = false;
    var introDoneDispatched = false;
    var stallTimer = null;

    if (!overlay || !videoWrap || !envVideo || !audio || !audioBtn) return;

    // Keep hero section hidden behind opaque overlay until envelope video completes
    document.documentElement.classList.add("wei-intro-pending");

    envVideo.muted = true;
    envVideo.defaultMuted = true;
    envVideo.playsInline = true;
    envVideo.setAttribute("muted", "");
    envVideo.setAttribute("playsinline", "");
    envVideo.setAttribute("webkit-playsinline", "");

    function setAudioIcons(isPlaying) {
        if (iconPause) iconPause.style.display = isPlaying ? "block" : "none";
        if (iconPlay) iconPlay.style.display = isPlaying ? "none" : "block";
    }

    function clearStallTimer() {
        if (stallTimer) {
            clearTimeout(stallTimer);
            stallTimer = null;
        }
    }

    function revealVideoLayer() {
        if (videoShown || introDoneDispatched) return;
        videoShown = true;
        // Overlay stays opaque underneath (z-index 99999) so hero can never bleed through
        videoWrap.classList.add("wei-video-in");
    }

    function finishIntro() {
        if (introDoneDispatched) return;
        introDoneDispatched = true;
        clearStallTimer();

        // Reveal hero section behind opaque videoWrap just before videoWrap dissolves out
        document.documentElement.classList.remove("wei-intro-pending");
        overlay.style.display = "none";

        window.dispatchEvent(new Event("webgencyIntroDone"));

        if (videoShown) {
            videoWrap.classList.remove("wei-video-in");
            videoWrap.classList.add("wei-video-out");
            setTimeout(function () {
                videoWrap.style.display = "none";
            }, 1450);
        } else {
            videoWrap.style.display = "none";
        }
    }

    function resetStallWatchdog(ms) {
        clearStallTimer();
        stallTimer = setTimeout(finishIntro, ms);
    }

    function onFirstFrameRendered() {
        if (videoShown || introDoneDispatched) return;
        revealVideoLayer();
        // Once first frame renders, give full 8.2s video ample time to emit `ended`
        resetStallWatchdog(12000);
    }

    function startEnvelopePlayback() {
        if (introDoneDispatched) return;
        envVideo.muted = true;
        envVideo.defaultMuted = true;
        envVideo.playsInline = true;

        // Only initiate load if browser hasn't started fetching yet
        if (envVideo.networkState === 0 || envVideo.networkState === 3) {
            try { envVideo.load(); } catch (err) {}
        }

        var playPromise;
        try {
            playPromise = envVideo.play();
        } catch (err) {
            finishIntro();
            return;
        }

        if (playPromise && typeof playPromise.then === "function") {
            playPromise.then(function () {
                if (typeof envVideo.requestVideoFrameCallback === "function") {
                    envVideo.requestVideoFrameCallback(onFirstFrameRendered);
                } else if (envVideo.readyState >= 2 && !envVideo.paused) {
                    requestAnimationFrame(onFirstFrameRendered);
                }
            }).catch(function () {
                // If playback is blocked (e.g. Low Power Mode), reveal hero cleanly without flashing
                setTimeout(finishIntro, 350);
            });
        }
    }

    function openEnvelope() {
        if (opened) return;
        opened = true;

        // Prevent repeated taps from interrupting the sequence while keeping overlay 100% opaque
        overlay.style.pointerEvents = "none";
        overlay.setAttribute("aria-disabled", "true");
        if (tapWrap) {
            tapWrap.style.opacity = "0";
        }

        audio.volume = 1;
        var audioPromise = audio.play();
        if (audioPromise && audioPromise.then) {
            audioPromise.then(function () {
                setAudioIcons(true);
            }).catch(function () {
                setAudioIcons(false);
            });
        } else {
            setAudioIcons(!audio.paused);
        }

        audioBtn.style.visibility = "visible";
        audioBtn.style.opacity = "1";

        // Start playback synchronously inside the tap so iPhone Safari immediately buffers & decodes
        startEnvelopePlayback();

        // Graceful stall fallback if slow network prevents buffering
        resetStallWatchdog(14000);
    }

    overlay.addEventListener("click", openEnvelope);
    overlay.addEventListener("keydown", function (evt) {
        if (opened) return;
        if (evt.key === "Enter" || evt.key === " ") {
            evt.preventDefault();
            openEnvelope();
        }
    });

    envVideo.addEventListener("playing", function () {
        if (opened && !videoShown) {
            if (typeof envVideo.requestVideoFrameCallback === "function") {
                envVideo.requestVideoFrameCallback(onFirstFrameRendered);
            } else {
                requestAnimationFrame(onFirstFrameRendered);
            }
        }
    });

    envVideo.addEventListener("timeupdate", function () {
        if (opened && !videoShown && envVideo.currentTime > 0) {
            onFirstFrameRendered();
        }
    });

    envVideo.addEventListener("ended", finishIntro, { once: true });
    envVideo.addEventListener("error", function () {
        if (opened) finishIntro();
    }, { once: true });

    function toggleAudio() {
        if (audio.paused) {
            var p = audio.play();
            if (p && p.then) {
                p.then(function () {
                    setAudioIcons(true);
                }).catch(function () {
                    setAudioIcons(false);
                });
            } else {
                setAudioIcons(true);
            }
        } else {
            audio.pause();
            setAudioIcons(false);
        }
    }

    audioBtn.addEventListener("click", toggleAudio);
    audioBtn.addEventListener("keydown", function (evt) {
        if (evt.key === "Enter" || evt.key === " ") {
            evt.preventDefault();
            toggleAudio();
        }
    });

    envVideo.preload = "auto";
    if (envVideo.readyState === 0 && envVideo.networkState === 0) {
        try { envVideo.load(); } catch (err) {}
    }
})();

/* ============================================================
   2. HERO VIDEO AUTOPLAY & INTRO OBSERVER
   ============================================================ */
(function () {
    "use strict";
    var video = document.getElementById("wlivVideo");
    var wrap = document.getElementById("wlivWrap");
    if (!video || !wrap) return;

    // Enforce muted & inline attributes before any playback attempt (required by Android/iOS)
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");

    var introDone = false;
    var isVisible = true;
    var interactionEvents = ["touchstart", "click", "scroll"];

    function isInViewport() {
        var rect = wrap.getBoundingClientRect();
        var vh = window.innerHeight || document.documentElement.clientHeight || 800;
        return rect.bottom > 0 && rect.top < vh;
    }

    function cleanupInteractionListeners() {
        interactionEvents.forEach(function (ev) {
            document.removeEventListener(ev, onUserRetry);
        });
        document.removeEventListener("visibilitychange", onVisibilityRetry);
    }

    function attemptPlay() {
        if (!introDone) return;
        if (!isVisible && !isInViewport()) return;
        if (!video.paused && !video.ended && video.readyState >= 2) return;

        video.muted = true;
        video.defaultMuted = true;
        video.playsInline = true;

        var playPromise;
        try {
            playPromise = video.play();
        } catch (err) {
            return;
        }
        if (playPromise && typeof playPromise.then === "function") {
            playPromise.then(function () {
                cleanupInteractionListeners();
            }).catch(function () {
                // Fallback handled by interaction/canplay listeners and matching poster image
            });
        }
    }

    function onUserRetry() {
        attemptPlay();
    }

    function onVisibilityRetry() {
        if (!document.hidden) attemptPlay();
    }

    window.addEventListener("webgencyIntroDone", function () {
        introDone = true;
        attemptPlay();
    });

    // If envelope is tapped before buffered, ensure browser starts fetching immediately
    var overlay = document.getElementById("weiOverlay");
    if (overlay) {
        overlay.addEventListener("click", function () {
            video.muted = true;
            video.defaultMuted = true;
            if (video.readyState === 0) {
                try { video.load(); } catch (err) {}
            }
        }, { once: true });
    }

    video.addEventListener("loadeddata", attemptPlay);
    video.addEventListener("canplay", attemptPlay);
    video.addEventListener("playing", cleanupInteractionListeners);

    interactionEvents.forEach(function (ev) {
        document.addEventListener(ev, onUserRetry, { passive: true });
    });
    document.addEventListener("visibilitychange", onVisibilityRetry);

    if ("IntersectionObserver" in window) {
        var obs = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                isVisible = entry.isIntersecting;
                if (isVisible) attemptPlay();
            });
        }, { threshold: 0.05 });
        obs.observe(wrap);
    }
})();

/* ============================================================
   3. WEDDING DATE SCROLL ENTRANCE
   ============================================================ */
(function () {
    "use strict";
    var inner = document.getElementById("tdrInner") || document.querySelector(".tdr-inner");
    if (!inner) return;

    function revealDate() {
        inner.classList.add("tdr-revealed");
    }

    if ("IntersectionObserver" in window) {
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    revealDate();
                    observer.unobserve(inner);
                }
            });
        }, { threshold: 0.2 });
        observer.observe(inner);
    } else {
        revealDate();
    }
})();

/* ============================================================
   4. FLIP COUNTDOWN TIMER (27 Dec 2026, 11:30 AM IST / +05:30)
   ============================================================ */
(function () {
    "use strict";
    var targetMs = new Date("2026-12-27T11:30:00+05:30").getTime();
    var container = document.getElementById("wcbContainer");
    var elDays = document.getElementById("wcb-num-days");
    var elHours = document.getElementById("wcb-num-hours");
    var elMins = document.getElementById("wcb-num-mins");
    var elSecs = document.getElementById("wcb-num-secs");
    if (!container || !elDays || !elHours || !elMins || !elSecs) return;

    var prev = { days: null, hours: null, minutes: null, seconds: null };
    var revealed = false;

    function flipDigit(el, value) {
        if (el.textContent === value) return;
        el.classList.add("wcb-flip-out");
        setTimeout(function () {
            el.classList.remove("wcb-flip-out");
            el.classList.add("wcb-flip-in");
            el.textContent = value;
            void el.offsetHeight;
            el.classList.remove("wcb-flip-in");
        }, 520);
    }

    function updateCountdown() {
        var diff = targetMs - Date.now();
        if (diff <= 0) {
            container.innerHTML = '<div style="font-family:\'NewFonts\',\'Ovo\',serif;font-size:28px;color:#806b43;text-align:center;">See you there!</div>';
            return;
        }
        var d = String(Math.floor(diff / 86400000));
        var h = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, "0");
        var m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
        var s = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");

        if (d !== prev.days) { flipDigit(elDays, d); prev.days = d; }
        if (h !== prev.hours) { flipDigit(elHours, h); prev.hours = h; }
        if (m !== prev.minutes) { flipDigit(elMins, m); prev.minutes = m; }
        if (s !== prev.seconds) { flipDigit(elSecs, s); prev.seconds = s; }
    }

    function revealCountdown() {
        if (revealed) return;
        revealed = true;
        document.querySelectorAll(".wcb-number, .wcb-label, .wcb-separator").forEach(function (el) {
            el.classList.add("wcb-revealed");
        });
    }

    updateCountdown();
    setInterval(updateCountdown, 1000);

    if ("IntersectionObserver" in window) {
        var obs = new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) {
                revealCountdown();
                obs.disconnect();
            }
        }, { threshold: 0.4 });
        obs.observe(container);
    } else {
        revealCountdown();
    }

    setTimeout(function () {
        var rect = container.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
            revealCountdown();
        }
    }, 200);
})();

/* ============================================================
   5. SMOOTH SCROLL CUE
   ============================================================ */
document.addEventListener("DOMContentLoaded", function () {
    var scrollCue = document.getElementById("tgScrollCue");
    if (scrollCue) {
        scrollCue.addEventListener("click", function (e) {
            var target = document.getElementById("rec2684632403");
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        });
    }
});

/* ============================================================
   6. WEDDING TIMELINE SCROLL-SYNCHRONISED FLOWER
   ============================================================ */
(function () {
    "use strict";
    var track = document.getElementById("tgTlTrack");
    var flower = document.getElementById("tgTlFlower");
    if (!track || !flower) return;

    var minY = 6;
    var bottomPad = 28;
    var ticking = false;
    var lastY = null;
    var lastDeg = null;

    function updateFlower() {
        ticking = false;
        var trackH = track.clientHeight;
        var flowerH = flower.offsetHeight || 50;
        var maxTravel = Math.max(0, trackH - flowerH - bottomPad - minY);
        var vh = window.innerHeight || document.documentElement.clientHeight || 800;
        var triggerY = vh * 0.5;
        var rect = track.getBoundingClientRect();

        var progress = maxTravel > 0 ? (triggerY - rect.top) / maxTravel : 0;
        if (progress < 0) progress = 0;
        if (progress > 1) progress = 1;

        var y = minY + progress * maxTravel;
        var deg = progress * 90;

        if (lastY !== null && Math.abs(y - lastY) < 0.05 && Math.abs(deg - lastDeg) < 0.05) {
            return;
        }
        lastY = y;
        lastDeg = deg;
        flower.style.transform = "translate3d(-50%, " + y.toFixed(2) + "px, 0) rotate(" + deg.toFixed(2) + "deg)";
    }

    function scheduleUpdate() {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(updateFlower);
        }
    }

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("orientationchange", scheduleUpdate, { passive: true });
    window.addEventListener("load", updateFlower);
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", updateFlower);
    } else {
        updateFlower();
    }
})();
