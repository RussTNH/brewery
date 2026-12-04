let deferredInstallPrompt = null;
const trackedOnceEvents = new Set();
const CHRISTMAS_THEME_ENABLED = true;
const CHRISTMAS_THEME_END = new Date(2027, 0, 7);

document.addEventListener("DOMContentLoaded", () => {
    setupChristmasTheme();
    registerServiceWorker();
    setupPwaInstall();
    trackPageView();
    loadBreweryContent();
});

function setupChristmasTheme() {
    if (!CHRISTMAS_THEME_ENABLED || new Date() >= CHRISTMAS_THEME_END) return;

    document.body.classList.add("christmas-theme");
    addChristmasGreeting();
    setupChristmasCountdown();

    const decoration = document.createElement("div");
    decoration.className = "christmas-decor";
    decoration.setAttribute("aria-hidden", "true");

    const isCompactScreen = window.matchMedia("(max-width: 600px)").matches;
    const lights = document.createElement("div");
    lights.className = "christmas-lights";
    const lightCount = isCompactScreen ? 10 : 16;

    for (let index = 0; index < lightCount; index += 1) {
        const bulb = document.createElement("span");
        bulb.className = `christmas-light christmas-light--${index % 4}`;
        bulb.style.setProperty("--light-left", `${((index + 0.5) / lightCount * 100).toFixed(2)}%`);
        bulb.style.setProperty("--light-drop", `${12 + Math.sin(index / (lightCount - 1) * Math.PI) * 15}px`);
        bulb.style.setProperty("--light-delay", `-${(index * 0.19).toFixed(2)}s`);
        lights.append(bulb);
    }

    decoration.append(lights);

    ["left", "right"].forEach(side => {
        const greenery = document.createElement("img");
        greenery.className = `christmas-greenery christmas-greenery--${side}`;
        greenery.src = "assets/christmas-greenery.svg";
        greenery.alt = "";
        greenery.decoding = "async";
        greenery.draggable = false;
        decoration.append(greenery);
    });

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!prefersReducedMotion) {
        const snow = document.createElement("div");
        snow.className = "christmas-snow";
        const flakeCount = isCompactScreen ? 30 : 44;

        for (let index = 0; index < flakeCount; index += 1) {
            const flake = document.createElement("span");
            const isCrystal = index % 3 === 0;
            flake.className = `christmas-snowflake christmas-snowflake--${isCrystal ? "crystal" : "dot"}`;
            flake.textContent = isCrystal ? "\u2744" : "\u2022";
            flake.style.setProperty("--snow-left", `${randomBetween(0, 100).toFixed(2)}vw`);
            flake.style.setProperty("--snow-size", `${randomBetween(8, 20).toFixed(1)}px`);
            flake.style.setProperty("--snow-speed", `${randomBetween(9, 17).toFixed(1)}s`);
            flake.style.setProperty("--snow-delay", `-${randomBetween(0, 17).toFixed(1)}s`);
            flake.style.setProperty("--snow-drift", `${randomBetween(-12, 12).toFixed(1)}vw`);
            flake.style.setProperty("--snow-opacity", randomBetween(0.46, 0.88).toFixed(2));
            snow.append(flake);
        }

        decoration.append(snow);
    }

    const santa = document.createElement("img");
    santa.className = "christmas-flyby";
    santa.src = "assets/santa-flyby.svg";
    santa.alt = "";
    santa.decoding = "async";
    santa.draggable = false;
    decoration.append(santa);
    document.body.append(decoration);

    if (!prefersReducedMotion) scheduleChristmasFlyby(santa, true);
    setupChristmasGiftPoster();
}

function addChristmasGreeting() {
    const host = document.body.dataset.page === "guide"
        ? document.querySelector(".hero")
        : document.querySelector(".intro-card");
    const logo = host?.querySelector(".hero-logo-frame, .intro-logo-frame");
    if (!host || !logo) return;

    const greeting = document.createElement("p");
    greeting.className = "christmas-greeting";
    greeting.textContent = "Merry Christmas";
    logo.insertAdjacentElement("afterend", greeting);
}

function setupChristmasGiftPoster() {
    const dismissalKey = "brewery-christmas-gift-poster-2026";

    try {
        if (window.sessionStorage.getItem(dismissalKey) === "dismissed") return;
    } catch (error) {
        // The poster still works if private browsing blocks session storage.
    }

    const pageRoot = document.querySelector("main");
    const previouslyFocused = document.activeElement;
    const pageWasInert = pageRoot?.inert === true;

    const modal = document.createElement("div");
    modal.className = "christmas-gift-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "christmas-gift-title");
    modal.setAttribute("aria-describedby", "christmas-gift-description");

    const dialog = document.createElement("div");
    dialog.className = "christmas-gift-dialog";

    const heading = document.createElement("h2");
    heading.id = "christmas-gift-title";
    heading.className = "visually-hidden";
    heading.textContent = "Christmas gifts from Clevedon Brewery";

    const description = document.createElement("p");
    description.id = "christmas-gift-description";
    description.className = "visually-hidden";
    description.textContent = "Choose a locally brewed ale gift box or Clevedon Brewery membership for 2027. Visit the Tap Bar and ask us for details.";

    const closeButton = document.createElement("button");
    closeButton.className = "christmas-gift-close";
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close Christmas gift poster");
    closeButton.append("Close ");

    const closeIcon = document.createElement("span");
    closeIcon.setAttribute("aria-hidden", "true");
    closeIcon.textContent = "\u00d7";
    closeButton.append(closeIcon);

    const poster = document.createElement("img");
    poster.className = "christmas-gift-poster";
    poster.src = "assets/christmas-gift-poster.png";
    poster.alt = "Clevedon Brewery Christmas gift poster advertising locally brewed ale gift boxes and 2027 brewery memberships.";
    poster.width = 1536;
    poster.height = 2186;
    poster.loading = "eager";
    poster.decoding = "async";
    poster.fetchPriority = "high";

    dialog.append(closeButton, heading, description, poster);
    modal.append(dialog);
    document.body.append(modal);
    document.body.classList.add("gift-poster-open");
    if (pageRoot) pageRoot.inert = true;

    const closePoster = () => {
        document.removeEventListener("keydown", handleKeydown);
        closeButton.removeEventListener("click", closePoster);
        modal.remove();
        document.body.classList.remove("gift-poster-open");
        if (pageRoot) pageRoot.inert = pageWasInert;

        try {
            window.sessionStorage.setItem(dismissalKey, "dismissed");
        } catch (error) {
            // Closing the poster does not depend on session storage.
        }

        if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
            previouslyFocused.focus({ preventScroll: true });
        }
    };

    function handleKeydown(event) {
        if (event.key === "Escape") {
            event.preventDefault();
            closePoster();
            return;
        }

        if (event.key === "Tab") {
            event.preventDefault();
            closeButton.focus({ preventScroll: true });
        }
    }

    closeButton.addEventListener("click", closePoster);
    document.addEventListener("keydown", handleKeydown);
    window.requestAnimationFrame(() => closeButton.focus({ preventScroll: true }));
}

function setupChristmasCountdown() {
    const hero = document.querySelector(".hero");
    if (!hero) return;

    const tagline = Array.from(hero.children).find(element =>
        element.tagName === "P" && !element.classList.contains("christmas-greeting")
    );
    if (!tagline) return;

    const christmasDay = Date.parse("2026-12-25T00:00:00Z");
    const boxingDay = Date.parse("2026-12-26T00:00:00Z");
    if (Date.now() >= boxingDay) return;

    const countdown = document.createElement("section");
    countdown.className = "christmas-countdown";
    countdown.setAttribute("aria-label", "Countdown to Christmas Day");

    const heading = document.createElement("p");
    heading.className = "christmas-countdown-heading";
    heading.textContent = "Christmas Countdown";
    countdown.append(heading);

    const grid = document.createElement("div");
    grid.className = "christmas-countdown-grid";
    grid.setAttribute("role", "timer");

    const values = new Map();
    [
        ["days", "Days"],
        ["hours", "Hours"],
        ["minutes", "Minutes"],
        ["seconds", "Seconds"]
    ].forEach(([key, label]) => {
        const ornament = document.createElement("div");
        ornament.className = "christmas-countdown-ornament";
        ornament.setAttribute("aria-label", `0 ${label.toLowerCase()}`);

        const value = document.createElement("span");
        value.className = "christmas-countdown-value";
        value.textContent = "00";
        values.set(key, value);

        const labelElement = document.createElement("span");
        labelElement.className = "christmas-countdown-label";
        labelElement.textContent = label;

        ornament.append(value, labelElement);
        grid.append(ornament);
    });
    countdown.append(grid);

    const caption = document.createElement("p");
    caption.className = "christmas-countdown-caption";
    caption.textContent = "Until Christmas Day";
    countdown.append(caption);
    tagline.insertAdjacentElement("afterend", countdown);

    let timer = null;
    let isComplete = false;
    let lastSummaryMinute = null;

    const cleanupCountdown = () => {
        if (timer !== null) window.clearTimeout(timer);
        timer = null;
        document.removeEventListener("visibilitychange", handleVisibilityChange);
    };

    const updateCountdown = () => {
        const now = Date.now();
        if (now >= boxingDay) {
            cleanupCountdown();
            countdown.remove();
            return "finished";
        }

        const remaining = christmasDay - now;

        if (remaining <= 0) {
            if (!isComplete) {
                isComplete = true;
                countdown.classList.add("is-complete");
                countdown.setAttribute("aria-label", "Merry Christmas from Clevedon Brewery and Tap Bar");
                heading.setAttribute("role", "status");
                heading.textContent = "Merry Christmas!";
                grid.hidden = true;
                caption.textContent = "From everyone at Clevedon Brewery & Tap Bar";
            }
            return "complete";
        }

        const totalSeconds = Math.ceil(remaining / 1000);
        const days = Math.floor(totalSeconds / 86400);
        const hours = Math.floor(totalSeconds % 86400 / 3600);
        const minutes = Math.floor(totalSeconds % 3600 / 60);
        const seconds = totalSeconds % 60;

        const setUnit = (key, amount, singularLabel) => {
            const value = values.get(key);
            value.textContent = String(amount).padStart(2, "0");
            const label = amount === 1 ? singularLabel : `${singularLabel}s`;
            value.parentElement.setAttribute("aria-label", `${amount} ${label}`);
        };
        setUnit("days", days, "day");
        setUnit("hours", hours, "hour");
        setUnit("minutes", minutes, "minute");
        setUnit("seconds", seconds, "second");

        const summaryMinute = Math.floor(totalSeconds / 60);
        if (summaryMinute !== lastSummaryMinute) {
            lastSummaryMinute = summaryMinute;
            const dayLabel = days === 1 ? "day" : "days";
            const hourLabel = hours === 1 ? "hour" : "hours";
            const minuteLabel = minutes === 1 ? "minute" : "minutes";
            countdown.setAttribute("aria-label", `${days} ${dayLabel}, ${hours} ${hourLabel} and ${minutes} ${minuteLabel} until Christmas Day`);
        }
        return "countdown";
    };

    const scheduleNextUpdate = () => {
        if (timer !== null) window.clearTimeout(timer);
        timer = null;

        const state = updateCountdown();
        if (state === "finished" || document.visibilityState === "hidden") return;

        const delay = state === "complete"
            ? Math.max(1000, boxingDay - Date.now() + 50)
            : 1000 - Date.now() % 1000 + 20;
        timer = window.setTimeout(scheduleNextUpdate, delay);
    };

    function handleVisibilityChange() {
        if (document.visibilityState === "hidden") {
            if (timer !== null) window.clearTimeout(timer);
            timer = null;
            return;
        }
        scheduleNextUpdate();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    scheduleNextUpdate();
}

function scheduleChristmasFlyby(santa, firstFlight = false) {
    let minimumDelay = firstFlight ? 5000 : 45000;
    let maximumDelay = firstFlight ? 9000 : 80000;

    if (firstFlight) {
        try {
            const lastFlight = Number(window.sessionStorage.getItem("brewery-christmas-flyby"));
            const remainingCooldown = 45000 - (Date.now() - lastFlight);
            if (lastFlight > 0 && remainingCooldown > 0) {
                minimumDelay += remainingCooldown;
                maximumDelay += remainingCooldown;
            }
        } catch (error) {
            // The decoration still works if private browsing blocks session storage.
        }
    }

    window.setTimeout(() => {
        if (document.visibilityState !== "visible") {
            scheduleChristmasFlyby(santa, true);
            return;
        }

        try {
            window.sessionStorage.setItem("brewery-christmas-flyby", String(Date.now()));
        } catch (error) {
            // The flight does not depend on session storage.
        }

        santa.classList.add("is-flying");
        santa.addEventListener("animationend", () => {
            santa.classList.remove("is-flying");
            scheduleChristmasFlyby(santa);
        }, { once: true });
    }, randomBetween(minimumDelay, maximumDelay));
}

function randomBetween(minimum, maximum) {
    return minimum + Math.random() * (maximum - minimum);
}

function trackEvent(eventName, { once = false } = {}) {
    if (once && trackedOnceEvents.has(eventName)) return;
    if (once) trackedOnceEvents.add(eventName);

    fetch("track.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: eventName }),
        cache: "no-store",
        credentials: "same-origin",
        keepalive: true
    }).then(response => {
        if (!response.ok) {
            console.debug(`Brewery statistics request returned ${response.status}.`);
        }
    }).catch(error => {
        // Tracking must never interrupt the public PWA. Do not retry because a
        // lost response may still have been counted by the server.
        console.debug("Brewery statistics request was not completed:", error);
    });
}

function trackPageView() {
    const pageEvents = {
        welcome: "welcome_view",
        guide: "guide_view"
    };
    const eventName = pageEvents[document.body.dataset.page];
    if (!eventName) return;

    const recordWhenVisible = () => {
        if (document.visibilityState === "hidden") return;
        document.removeEventListener("visibilitychange", recordWhenVisible);
        trackEvent(eventName, { once: true });
    };

    if (document.visibilityState === "hidden") {
        document.addEventListener("visibilitychange", recordWhenVisible);
    } else {
        recordWhenVisible();
    }
}

function trackElementView(element, eventName) {
    let isHalfVisible = false;
    let observer = null;

    const cleanup = () => {
        document.removeEventListener("visibilitychange", recordIfVisible);
        window.removeEventListener("scroll", checkViewportFallback);
        window.removeEventListener("resize", checkViewportFallback);
        if (observer) observer.disconnect();
    };

    const recordIfVisible = () => {
        if (!isHalfVisible || document.visibilityState === "hidden") return;
        cleanup();
        trackEvent(eventName, { once: true });
    };

    const checkViewportFallback = () => {
        const rect = element.getBoundingClientRect();
        const visibleHeight = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
        isHalfVisible = rect.height > 0 && visibleHeight / rect.height >= 0.5;
        recordIfVisible();
    };

    document.addEventListener("visibilitychange", recordIfVisible);

    if (!("IntersectionObserver" in window)) {
        window.addEventListener("scroll", checkViewportFallback, { passive: true });
        window.addEventListener("resize", checkViewportFallback);
        checkViewportFallback();
        return;
    }

    observer = new IntersectionObserver(entries => {
        const entry = entries.find(candidate => candidate.target === element);
        if (!entry) return;
        isHalfVisible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
        recordIfVisible();
    }, { threshold: [0.5] });

    observer.observe(element);
}

function isIosDevice() {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent)
        || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
}

function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
        window.addEventListener("load", () => {
            navigator.serviceWorker.register("sw.js").catch(error => {
                console.error("Brewery PWA service worker registration failed:", error);
            });
        });
    }
}

function setupPwaInstall() {
    const installButton = document.getElementById("install-app-button");
    const iosInstall = document.getElementById("ios-install");
    const isIos = isIosDevice();
    const isAndroid = /android/i.test(window.navigator.userAgent);
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

    if (isIos && !isStandalone && iosInstall) {
        iosInstall.hidden = false;
        trackElementView(iosInstall, "ios_instructions");
    }

    window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        deferredInstallPrompt = event;
        if (installButton && !isStandalone) installButton.hidden = false;
    });

    if (installButton) {
        installButton.addEventListener("click", async () => {
            if (!deferredInstallPrompt) return;

            const installPrompt = deferredInstallPrompt;
            deferredInstallPrompt = null;
            installButton.hidden = true;

            try {
                const promptResult = installPrompt.prompt();
                trackEvent("install_click");
                await promptResult;
            } catch (error) {
                console.error("Brewery PWA install prompt failed:", error);
            }
        });
    }

    window.addEventListener("appinstalled", () => {
        deferredInstallPrompt = null;
        if (installButton) installButton.hidden = true;
        if (iosInstall) iosInstall.hidden = true;
        if (isAndroid) trackEvent("android_install", { once: true });
    });
}

async function loadBreweryContent() {
    await Promise.all([
        loadAles(),
        loadEvents()
    ]);
}

async function loadAles() {
    const container = document.getElementById("ale-list");
    if (!container) return;

    try {
        const response = await fetch("live-data/data/beers.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load ales");

        const ales = await response.json();
        const visibleAles = ales.filter(ale => String(ale.status || "On Tap").toLowerCase() !== "off tap");

        container.innerHTML = visibleAles.map(ale => `
            <article class="item ale">
                <div class="ale-copy">
                    <span class="tag">${escapeHtml(ale.status || "On Tap")}</span>
                    <h3>${escapeHtml(ale.name || "")}</h3>
                    <p>${escapeHtml(ale.description || "")}</p>
                </div>
                ${ale.image ? `<img class="beer-art" src="${escapeAttribute(ale.image)}" alt="${escapeAttribute(ale.alt || `${ale.name || "Ale"} artwork`)}">` : ""}
            </article>
        `).join("");
    } catch (error) {
        console.error("Unable to load brewery ales:", error);
    }
}

async function loadEvents() {
    const container = document.getElementById("event-list");
    if (!container) return;

    try {
        const response = await fetch("live-data/data/events.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load events");

        const events = await response.json();
        const visibleEvents = events.filter(event => String(event.status || "Coming Up").toLowerCase() !== "hidden");

        container.innerHTML = visibleEvents.map(event => {
            const when = formatEventWhen(event.date, event.time);
            return `
                <article class="item event${event.image ? " ale" : ""}">
                    <div class="ale-copy">
                        <span class="tag">${escapeHtml(event.status || "Coming Up")}</span>
                        <h3>${escapeHtml(event.title || "")}</h3>
                        ${when ? `<p><strong>${escapeHtml(when)}</strong></p>` : ""}
                        ${event.description ? `<p>${escapeHtml(event.description)}</p>` : ""}
                    </div>
                    ${event.image ? `<img class="beer-art event-art" src="${escapeAttribute(event.image)}" alt="${escapeAttribute(`${event.title || "Event"} artwork`)}">` : ""}
                </article>
            `;
        }).join("");
    } catch (error) {
        console.error("Unable to load brewery events:", error);
    }
}

function formatEventWhen(date, time) {
    if (!date && !time) return "";

    let dateText = "";
    if (date) {
        const parts = String(date).split("-");
        if (parts.length === 3) dateText = `${parts[2]}/${parts[1]}/${parts[0]}`;
        else dateText = String(date);
    }

    let timeText = "";
    if (time) {
        const parts = String(time).split(":");
        if (parts.length >= 2) timeText = `${parts[0]}:${parts[1]}`;
        else timeText = String(time);
    }

    return [dateText, timeText].filter(Boolean).join(" · ");
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
    return escapeHtml(value);
}
