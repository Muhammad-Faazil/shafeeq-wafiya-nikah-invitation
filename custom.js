/**
 * Timeless Grace - Custom Scripts
 * Interactive features:
 * 1. Envelope Opening & Background Music (autoplay-safe on user interaction)
 * 2. Hero Video Autoplay & Intro Observer
 * 3. Wedding Date Scroll Entrance (27 December 2026)
 * 4. Flip Countdown Timer (2026-12-27T11:30:00+05:30)
 * 5. Smooth Scroll Cue
 */

/* ============================================================
   1. ENVELOPE OPENING & BACKGROUND MUSIC
   ============================================================ */
(function () {
    "use strict";
    var overlay = document.getElementById("weiOverlay");
    var videoWrap = document.getElementById("weiVideoWrap");
    var envVideo = document.getElementById("weiVideo");
    var audio = document.getElementById("weiAudio");
    var audioBtn = document.getElementById("weiAudioBtn");
    var iconPause = document.getElementById("weiIconPause");
    var iconPlay = document.getElementById("weiIconPlay");
    var opened = false;
    var introDoneDispatched = false;

    if (!overlay || !videoWrap || !envVideo || !audio || !audioBtn) return;

    function setAudioIcons(isPlaying) {
        if (iconPause) iconPause.style.display = isPlaying ? "block" : "none";
        if (iconPlay) iconPlay.style.display = isPlaying ? "none" : "block";
    }

    function finishIntro() {
        if (introDoneDispatched) return;
        introDoneDispatched = true;
        window.dispatchEvent(new Event("webgencyIntroDone"));
        videoWrap.classList.remove("wei-video-in");
        videoWrap.classList.add("wei-video-out");
        setTimeout(function () {
            videoWrap.style.display = "none";
        }, 1400);
    }

    function playEnvelopeVideo() {
        videoWrap.classList.add("wei-video-in");
        requestAnimationFrame(function () {
            var p = envVideo.play();
            if (p && p.catch) {
                p.catch(function () {
                    setTimeout(finishIntro, 600);
                });
            }
        });
    }

    function openEnvelope() {
        if (opened) return;
        opened = true;

        overlay.style.opacity = "0";
        overlay.style.pointerEvents = "none";
        setTimeout(function () {
            overlay.style.display = "none";
        }, 1400);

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

        if (envVideo.readyState >= 2) {
            playEnvelopeVideo();
        } else {
            envVideo.addEventListener("loadeddata", playEnvelopeVideo, { once: true });
            envVideo.load();
        }

        // Safety fallback in case video playback stalls on mobile low-power mode
        setTimeout(finishIntro, 5500);
    }

    overlay.addEventListener("click", openEnvelope);
    overlay.addEventListener("keydown", function (evt) {
        if (evt.key === "Enter" || evt.key === " ") {
            evt.preventDefault();
            openEnvelope();
        }
    });

    envVideo.addEventListener("timeupdate", function () {
        if (envVideo.duration && envVideo.currentTime >= envVideo.duration - 0.8) {
            finishIntro();
        }
    });
    envVideo.addEventListener("ended", finishIntro);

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
    envVideo.load();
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
