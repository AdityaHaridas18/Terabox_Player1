(() => {
  "use strict";

  const PAGE_SIZE = 24;

  const DATA_FILES = {
    catalogue: "catalogue_pages_1_22.json",
    moviesPrimary: "play4u_movies_final.json",
    moviesFallback: "play4u_movies_corrected_urls.json",
    series: "play4u_series_episodes_with_embeds.json"
  };

  const LANGUAGE_LABELS = {
    hi: "Hindi",
    en: "English",
    ta: "Tamil",
    te: "Telugu",
    ml: "Malayalam",
    kn: "Kannada",
    mr: "Marathi",
    pa: "Punjabi",
    bn: "Bengali",
    gu: "Gujarati",
    bho: "Bhojpuri",
    ko: "Korean",
    ja: "Japanese",
    zh: "Chinese",
    es: "Spanish",
    fr: "French",
    de: "German",
    it: "Italian",
    pt: "Portuguese",
    tr: "Turkish",
    th: "Thai",
    id: "Indonesian",
    pl: "Polish",
    nl: "Dutch",
    hu: "Hungarian",
    fi: "Finnish",
    eu: "Basque"
  };

  const state = {
    items: [],
    moviesById: new Map(),
    seriesById: new Map(),
    filteredItems: [],
    visibleLimit: PAGE_SIZE,
    activeCategory: "all",
    searchQuery: "",
    genreFilter: "",
    yearFilter: "",
    qualityFilter: "",
    currentSeriesItem: null,
    activeSeasonNumber: null,
    currentWatch: null,
    savedScrollY: 0,
    stats: {
      totalCatalogue: 0,
      moviesTotal: 0,
      moviesAvailable: 0,
      moviesUnavailable: 0,
      moviesReview: 0,
      seriesTotal: 0,
      seriesAvailable: 0,
      seriesUnavailable: 0,
      episodesTotal: 0,
      episodesAvailable: 0,
      episodesUnavailable: 0
    }
  };

  // DOM References
  const dom = {
    brandLogo: document.getElementById("brandLogo"),
    navHomeBtn: document.getElementById("navHomeBtn"),
    categoryTabs: document.getElementById("categoryTabs"),
    countTabAll: document.getElementById("countTabAll"),
    countTabMovies: document.getElementById("countTabMovies"),
    countTabSeries: document.getElementById("countTabSeries"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),

    loadingState: document.getElementById("loadingState"),
    loadingStatusText: document.getElementById("loadingStatusText"),
    errorState: document.getElementById("errorState"),
    errorMessage: document.getElementById("errorMessage"),
    errorHint: document.getElementById("errorHint"),
    retryLoadBtn: document.getElementById("retryLoadBtn"),

    catalogueView: document.getElementById("catalogueView"),
    heroSpotlight: document.getElementById("heroSpotlight"),
    heroBackdrop: document.getElementById("heroBackdrop"),
    heroBadges: document.getElementById("heroBadges"),
    heroTitle: document.getElementById("heroTitle"),
    heroMeta: document.getElementById("heroMeta"),
    heroActions: document.getElementById("heroActions"),

    statMoviesCount: document.getElementById("statMoviesCount"),
    statSeriesCount: document.getElementById("statSeriesCount"),
    statPlayableCount: document.getElementById("statPlayableCount"),
    statUnavailablePill: document.getElementById("statUnavailablePill"),
    statUnavailableCount: document.getElementById("statUnavailableCount"),

    genreFilter: document.getElementById("genreFilter"),
    yearFilter: document.getElementById("yearFilter"),
    qualityFilter: document.getElementById("qualityFilter"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    resultsSummary: document.getElementById("resultsSummary"),
    catalogueGrid: document.getElementById("catalogueGrid"),
    noResultsState: document.getElementById("noResultsState"),
    noResultsText: document.getElementById("noResultsText"),
    noResultsResetBtn: document.getElementById("noResultsResetBtn"),
    paginationBar: document.getElementById("paginationBar"),
    paginationInfo: document.getElementById("paginationInfo"),
    loadMoreBtn: document.getElementById("loadMoreBtn"),
    showAllBtn: document.getElementById("showAllBtn"),

    seriesView: document.getElementById("seriesView"),
    seriesBackdrop: document.getElementById("seriesBackdrop"),
    seriesBackBtn: document.getElementById("seriesBackBtn"),
    seriesHomeBtn: document.getElementById("seriesHomeBtn"),
    seriesPoster: document.getElementById("seriesPoster"),
    seriesBadges: document.getElementById("seriesBadges"),
    seriesTitle: document.getElementById("seriesTitle"),
    seriesMetaRow: document.getElementById("seriesMetaRow"),
    seriesDescription: document.getElementById("seriesDescription"),
    seriesStatsRow: document.getElementById("seriesStatsRow"),
    seasonEpisodeCount: document.getElementById("seasonEpisodeCount"),
    seasonSelector: document.getElementById("seasonSelector"),
    episodeList: document.getElementById("episodeList"),

    watchView: document.getElementById("watchView"),
    watchBackBtn: document.getElementById("watchBackBtn"),
    watchBackLabel: document.getElementById("watchBackLabel"),
    watchHomeBtn: document.getElementById("watchHomeBtn"),
    watchDirectLink: document.getElementById("watchDirectLink"),
    playerIframe: document.getElementById("playerIframe"),
    watchBadges: document.getElementById("watchBadges"),
    watchTitle: document.getElementById("watchTitle"),
    watchMeta: document.getElementById("watchMeta"),
    watchEpisodeNav: document.getElementById("watchEpisodeNav"),
    watchPrevEpBtn: document.getElementById("watchPrevEpBtn"),
    watchNextEpBtn: document.getElementById("watchNextEpBtn"),
    watchDescription: document.getElementById("watchDescription"),

    footerSummary: document.getElementById("footerSummary"),
    backToTopBtn: document.getElementById("backToTopBtn")
  };

  /* =========================================================
     Normalization & Validation Utilities
     ========================================================= */

  function normalizeText(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/['"`]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function normalizeUrl(url) {
    if (!url || typeof url !== "string") return "";
    return url.trim().replace(/\/+$/, "").toLowerCase();
  }

  function extractUrlSlug(url) {
    if (!url || typeof url !== "string") return "";
    try {
      const parsed = new URL(url.trim());
      const segments = parsed.pathname.split("/").filter(Boolean);
      return segments.length ? segments[segments.length - 1].toLowerCase() : "";
    } catch {
      const parts = url.trim().split("/").filter(Boolean);
      return parts.length ? parts[parts.length - 1].toLowerCase() : "";
    }
  }

  /**
   * Validates that a URL is a genuine Playdrive embed URL and never a trailer or external host.
   * @param {string} rawUrl
   * @param {"movie"|"episode"} kind
   * @returns {string|null} Validated URL string or null
   */
  function validatePlaydriveUrl(rawUrl, kind = "movie") {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;

    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    const fullLower = trimmed.toLowerCase();

    // Strictly reject trailer / non-Playdrive video hosts
    const blockedHosts = ["youtube.com", "youtu.be", "vimeo.com", "dailymotion.com", "imdb.com"];
    if (blockedHosts.some((blocked) => host === blocked || host.endsWith(`.${blocked}`))) {
      return null;
    }
    if (fullLower.includes("trailer")) {
      return null;
    }

    // Must belong to a Playdrive domain
    const isPlaydriveDomain =
      host === "playdrive.vip" ||
      host.endsWith(".playdrive.vip") ||
      /^([a-z0-9-]+\.)*playdrive\.[a-z]{2,}$/.test(host);

    if (!isPlaydriveDomain) {
      return null;
    }

    // Must be an actual embed/player path
    if (kind === "movie") {
      const validMovieEmbed = /^\/(e|embed|v)\/[a-z0-9_-]+/i.test(parsed.pathname);
      return validMovieEmbed ? trimmed : null;
    }

    const validSeriesEmbed =
      /^\/series\/[^/]+\/s-\d+\/ep-\d+/i.test(parsed.pathname) ||
      /^\/(e|embed)\/[a-z0-9_-]+/i.test(parsed.pathname);
    return validSeriesEmbed ? trimmed : null;
  }

  /* =========================================================
     Reusable Record Matching
     ========================================================= */

  /**
   * Builds multi-key lookup maps so catalogue records match reliably by ID, URL, slug, or unique title.
   * @param {Array<object>} records
   */
  function buildRecordLookupIndex(records) {
    const byId = new Map();
    const byDetailUrl = new Map();
    const bySlug = new Map();
    const byTitleYear = new Map();
    const byTitle = new Map();

    for (const record of records) {
      if (!record || typeof record !== "object") continue;

      const id = record.id ? String(record.id).trim() : "";
      if (id && !byId.has(id)) {
        byId.set(id, record);
      }

      const normUrl = normalizeUrl(record.detail_url);
      if (normUrl && !byDetailUrl.has(normUrl)) {
        byDetailUrl.set(normUrl, record);
      }

      const slug = extractUrlSlug(record.detail_url);
      if (slug && !bySlug.has(slug)) {
        bySlug.set(slug, record);
      }

      const normTitle = normalizeText(record.title || record.attributes?.title);
      const year = String(record.year || record.attributes?.year || "").trim();
      if (normTitle) {
        if (year) {
          const tyKey = `${normTitle}|${year}`;
          if (!byTitleYear.has(tyKey)) byTitleYear.set(tyKey, []);
          byTitleYear.get(tyKey).push(record);
        }
        if (!byTitle.has(normTitle)) byTitle.set(normTitle, []);
        byTitle.get(normTitle).push(record);
      }
    }

    return { byId, byDetailUrl, bySlug, byTitleYear, byTitle };
  }

  /**
   * Reusable matching helper for movie and series records.
   * Priority: ID -> detail_url -> URL slug -> exact normalized title+year -> unique normalized title.
   */
  function matchCatalogueRecord(catalogueItem, lookupIndex) {
    if (!catalogueItem || !lookupIndex) return null;

    const id = catalogueItem.id ? String(catalogueItem.id).trim() : "";
    if (id && lookupIndex.byId.has(id)) {
      return lookupIndex.byId.get(id);
    }

    const normUrl = normalizeUrl(catalogueItem.detail_url);
    if (normUrl && lookupIndex.byDetailUrl.has(normUrl)) {
      return lookupIndex.byDetailUrl.get(normUrl);
    }

    const slug = extractUrlSlug(catalogueItem.detail_url);
    if (slug && lookupIndex.bySlug.has(slug)) {
      return lookupIndex.bySlug.get(slug);
    }

    const normTitle = normalizeText(catalogueItem.title || catalogueItem.attributes?.title);
    const year = String(catalogueItem.year || catalogueItem.attributes?.year || "").trim();
    if (normTitle && year) {
      const matches = lookupIndex.byTitleYear.get(`${normTitle}|${year}`);
      if (matches && matches.length === 1) return matches[0];
    }

    if (normTitle) {
      const matches = lookupIndex.byTitle.get(normTitle);
      if (matches && matches.length === 1) return matches[0];
    }

    return null;
  }

  /* =========================================================
     Playdrive Resolution for Movies & Series
     ========================================================= */

  function resolveMoviePlaydrive(movieRecord) {
    if (!movieRecord) {
      return { status: "unavailable", url: null, candidates: [] };
    }

    const rawCandidates = Array.isArray(movieRecord.playdrive_candidates)
      ? movieRecord.playdrive_candidates
      : [];

    const validCandidates = [];
    const seen = new Set();

    for (const candidate of rawCandidates) {
      const valid = validatePlaydriveUrl(candidate, "movie");
      if (valid && !seen.has(valid)) {
        seen.add(valid);
        validCandidates.push(valid);
      }
    }

    const primaryValid = validatePlaydriveUrl(movieRecord.playdrive_url, "movie");
    if (primaryValid && !seen.has(primaryValid)) {
      seen.add(primaryValid);
      validCandidates.unshift(primaryValid);
    }

    // Never randomly pick one if multiple distinct Playdrive candidates exist
    if (validCandidates.length > 1) {
      return {
        status: "review_needed",
        url: null,
        candidates: validCandidates
      };
    }

    if (primaryValid) {
      return {
        status: "available",
        url: primaryValid,
        candidates: validCandidates
      };
    }

    if (validCandidates.length === 1) {
      return {
        status: "available",
        url: validCandidates[0],
        candidates: validCandidates
      };
    }

    return { status: "unavailable", url: null, candidates: [] };
  }

  function resolveEpisodePlaydrive(ep) {
    if (!ep || typeof ep !== "object") {
      return { status: "unavailable", url: null };
    }

    const rawCandidates = Array.isArray(ep.playdrive_candidates) ? ep.playdrive_candidates : [];
    const seen = new Set();
    const validCandidates = [];

    for (const candidate of rawCandidates) {
      const valid = validatePlaydriveUrl(candidate, "episode");
      if (valid && !seen.has(valid)) {
        seen.add(valid);
        validCandidates.push(valid);
      }
    }

    for (const fieldUrl of [ep.playdrive_embed_url, ep.playdrive_url, ep.embed_url, ep.video_metadata?.embedUrl]) {
      const valid = validatePlaydriveUrl(fieldUrl, "episode");
      if (valid && !seen.has(valid)) {
        seen.add(valid);
        validCandidates.push(valid);
      }
    }

    if (validCandidates.length > 1) {
      return { status: "review_needed", url: null };
    }

    if (validCandidates.length === 1) {
      return { status: "available", url: validCandidates[0] };
    }

    return { status: "unavailable", url: null };
  }

  function formatDuration(isoDuration) {
    if (!isoDuration || typeof isoDuration !== "string") return "";
    const match = isoDuration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
    if (!match) return "";
    const hours = Number(match[1] || 0);
    const mins = Number(match[2] || 0);
    if (hours && mins) return `${hours}h ${mins}m`;
    if (hours) return `${hours}h`;
    if (mins) return `${mins}m`;
    return "";
  }

  function formatGenres(genresStr) {
    if (!genresStr) return [];
    return String(genresStr)
      .split(",")
      .map((g) => g.trim())
      .filter(Boolean)
      .map((g) =>
        g
          .split("-")
          .map((word) => (word.toLowerCase() === "sci" ? "Sci" : word.charAt(0).toUpperCase() + word.slice(1)))
          .join("-")
      );
  }

  function formatLanguages(langStr) {
    if (!langStr) return [];
    return String(langStr)
      .split(",")
      .map((code) => code.trim().toLowerCase())
      .filter(Boolean)
      .map((code) => LANGUAGE_LABELS[code] || code.toUpperCase());
  }

  function extractEpisodeDuration(ep) {
    const vmDur = formatDuration(ep.video_metadata?.duration);
    if (vmDur) return vmDur;

    const raw = ep.title ? String(ep.title).trim() : "";
    const match = raw.match(/\s(\d+h(?:\s*\d+m)?|\d+m)$/i);
    return match ? match[1] : "";
  }

  function cleanEpisodeTitle(ep, seriesTitle) {
    const vmName = ep.video_metadata?.name ? String(ep.video_metadata.name).trim() : "";
    if (vmName) {
      const colonIdx = vmName.indexOf(":");
      if (colonIdx !== -1 && colonIdx < vmName.length - 1) {
        const prefix = vmName.slice(0, colonIdx).toLowerCase();
        if (prefix.includes(`s${String(ep.season_number).padStart(2, "0")}`) || prefix.includes(seriesTitle.toLowerCase())) {
          return vmName.slice(colonIdx + 1).trim();
        }
      }
      return vmName;
    }

    let raw = ep.title ? String(ep.title).trim() : "";
    if (!raw) return `Episode ${ep.episode_number}`;

    // Strip season banner prefix if ep 1 title contains "S01 - Season 1 <synopsis> 8 episodes · 2020"
    if (/^S\d+\s*-\s*Season\s+\d+\s+/i.test(raw)) {
      return `Episode ${ep.episode_number}`;
    }

    // Strip redundant leading episode number ("01 Secrets..." -> "Secrets...") and trailing runtime (" 52m")
    raw = raw.replace(/^\d{1,3}\s+/, "").replace(/\s(?:\d+h(?:\s*\d+m)?|\d+m)$/i, "").trim();
    return raw || `Episode ${ep.episode_number}`;
  }

  function extractSeriesDescription(seriesItem, seriesRecord) {
    if (seriesRecord?.description) return seriesRecord.description;

    const firstSeason = seriesRecord?.seasons?.[0];
    const firstEp = firstSeason?.episodes?.[0];
    if (firstEp?.title && typeof firstEp.title === "string") {
      // Many records store the season/series synopsis inside episode 1's raw title banner:
      // e.g. "S01 - Season 1 <Series synopsis> 8 episodes · 2020"
      const match = firstEp.title.match(/^S\d+\s*-\s*Season\s+\d+\s+(.+?)(?:\s+\d+\s+episodes?\s*·|\s*$)/i);
      if (match && match[1] && match[1].trim().length > 25) {
        return match[1].trim();
      }
    }

    const parts = [];
    if (seriesItem.genresList.length) parts.push(seriesItem.genresList.join(", "));
    if (seriesItem.languagesList.length) parts.push(`Audio: ${seriesItem.languagesList.join(", ")}`);
    if (seriesItem.year) parts.push(`Released ${seriesItem.year}`);
    return parts.join(" • ");
  }

  /* =========================================================
     JSON Fetching & Indexing
     ========================================================= */

  async function fetchJson(path) {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load ${path} (HTTP ${response.status})`);
    }
    return response.json();
  }

  async function fetchMoviesJson() {
    try {
      const data = await fetchJson(DATA_FILES.moviesPrimary);
      return { file: DATA_FILES.moviesPrimary, data };
    } catch (primaryErr) {
      try {
        const data = await fetchJson(DATA_FILES.moviesFallback);
        return { file: DATA_FILES.moviesFallback, data };
      } catch {
        throw primaryErr;
      }
    }
  }

  async function loadAllData() {
    showLoading(true);
    hideError();

    try {
      dom.loadingStatusText.textContent = "Fetching catalogue, movie Playdrive links, and series episodes...";

      const [catalogueRaw, moviesResult, seriesRaw] = await Promise.all([
        fetchJson(DATA_FILES.catalogue),
        fetchMoviesJson(),
        fetchJson(DATA_FILES.series)
      ]);

      const catalogueList = Array.isArray(catalogueRaw)
        ? catalogueRaw
        : Array.isArray(catalogueRaw?.results)
          ? catalogueRaw.results
          : [];

      const moviesList = Array.isArray(moviesResult.data)
        ? moviesResult.data
        : Array.isArray(moviesResult.data?.results)
          ? moviesResult.data.results
          : [];

      const seriesList = Array.isArray(seriesRaw)
        ? seriesRaw
        : Array.isArray(seriesRaw?.results)
          ? seriesRaw.results
          : [];

      if (!catalogueList.length) {
        throw new Error(`${DATA_FILES.catalogue} loaded but contains 0 records.`);
      }

      dom.loadingStatusText.textContent = "Matching movies and series episodes...";

      const movieLookup = buildRecordLookupIndex(moviesList);
      const seriesLookup = buildRecordLookupIndex(seriesList);

      const seenIds = new Set();
      const seenUrls = new Set();
      const normalizedItems = [];

      const stats = {
        totalCatalogue: 0,
        moviesTotal: 0,
        moviesAvailable: 0,
        moviesUnavailable: 0,
        moviesReview: 0,
        seriesTotal: 0,
        seriesAvailable: 0,
        seriesUnavailable: 0,
        episodesTotal: 0,
        episodesAvailable: 0,
        episodesUnavailable: 0
      };

      for (const raw of catalogueList) {
        if (!raw || typeof raw !== "object") continue;

        const id = raw.id ? String(raw.id).trim() : "";
        const normDetailUrl = normalizeUrl(raw.detail_url);

        // Avoid duplicate cards
        if ((id && seenIds.has(id)) || (normDetailUrl && seenUrls.has(normDetailUrl))) {
          continue;
        }
        if (id) seenIds.add(id);
        if (normDetailUrl) seenUrls.add(normDetailUrl);

        const type = String(raw.type || "").toLowerCase() === "series" ? "series" : "movie";
        const title = raw.title || raw.attributes?.title || "Untitled";
        const year = String(raw.year || raw.attributes?.year || "").trim();
        const quality = String(raw.quality || raw.attributes?.quality || "").trim();
        const genresRaw = raw.genres || raw.attributes?.genres || "";
        const languageRaw = raw.language || raw.attributes?.langs || "";
        const genresList = formatGenres(genresRaw);
        const languagesList = formatLanguages(languageRaw);

        const searchBlob = [
          title,
          id,
          year,
          quality,
          type,
          genresRaw,
          genresList.join(" "),
          languageRaw,
          languagesList.join(" "),
          raw.search_metadata || raw.attributes?.search || ""
        ]
          .join(" ")
          .toLowerCase();

        const item = {
          id,
          type,
          title,
          year,
          quality,
          posterUrl: raw.poster_url || "",
          detailUrl: raw.detail_url || "",
          genresRaw,
          genresList,
          languageRaw,
          languagesList,
          searchBlob,
          raw,
          playdriveStatus: "unavailable",
          playdriveUrl: null,
          seriesData: null
        };

        if (type === "movie") {
          stats.moviesTotal += 1;
          const matchedMovie = matchCatalogueRecord(item, movieLookup);
          const resolution = resolveMoviePlaydrive(matchedMovie);
          item.playdriveStatus = resolution.status;
          item.playdriveUrl = resolution.url;

          if (resolution.status === "available") {
            stats.moviesAvailable += 1;
          } else if (resolution.status === "review_needed") {
            stats.moviesReview += 1;
          } else {
            stats.moviesUnavailable += 1;
          }
        } else {
          stats.seriesTotal += 1;
          const matchedSeries = matchCatalogueRecord(item, seriesLookup);
          if (matchedSeries && Array.isArray(matchedSeries.seasons) && matchedSeries.seasons.length) {
            const processedSeasons = matchedSeries.seasons.map((season, sIdx) => {
              const seasonNum = Number(season.season_number || sIdx + 1);
              const episodes = (season.episodes || []).map((ep, eIdx) => {
                const epResolution = resolveEpisodePlaydrive(ep);
                stats.episodesTotal += 1;
                if (epResolution.status === "available") {
                  stats.episodesAvailable += 1;
                } else {
                  stats.episodesUnavailable += 1;
                }

                return {
                  seasonNumber: Number(ep.season_number || seasonNum),
                  episodeNumber: Number(ep.episode_number || eIdx + 1),
                  title: cleanEpisodeTitle(ep, title),
                  description: ep.video_metadata?.description || "",
                  duration: extractEpisodeDuration(ep),
                  thumbnailUrl: ep.video_metadata?.thumbnailUrl?.[0] || item.posterUrl,
                  playdriveStatus: epResolution.status,
                  playdriveUrl: epResolution.url
                };
              });

              return {
                seasonNumber: seasonNum,
                episodes,
                availableCount: episodes.filter((e) => e.playdriveStatus === "available").length
              };
            });

            const totalEpisodes = processedSeasons.reduce((sum, s) => sum + s.episodes.length, 0);
            const availableEpisodes = processedSeasons.reduce((sum, s) => sum + s.availableCount, 0);
            const firstLandscapeThumb = processedSeasons[0]?.episodes[0]?.thumbnailUrl || "";

            item.seriesData = {
              seasons: processedSeasons,
              totalSeasons: processedSeasons.length,
              totalEpisodes,
              availableEpisodes,
              backdropUrl: firstLandscapeThumb,
              description: extractSeriesDescription(item, matchedSeries)
            };

            if (availableEpisodes > 0) {
              item.playdriveStatus = "available";
              stats.seriesAvailable += 1;
            } else {
              item.playdriveStatus = "unavailable";
              stats.seriesUnavailable += 1;
            }
          } else {
            item.playdriveStatus = "unavailable";
            stats.seriesUnavailable += 1;
          }
        }

        normalizedItems.push(item);
      }

      stats.totalCatalogue = normalizedItems.length;
      state.items = normalizedItems;
      state.stats = stats;
      state.moviesById = new Map(normalizedItems.filter((i) => i.type === "movie").map((i) => [i.id, i]));
      state.seriesById = new Map(normalizedItems.filter((i) => i.type === "series").map((i) => [i.id, i]));

      populateFacetFilters(normalizedItems);
      updateCountersUI();
      renderFeaturedHero(normalizedItems);
      applyFiltersAndRender();

      showLoading(false);
      handleHashRoute();
    } catch (err) {
      console.error("Error loading HDHUB4U data:", err);
      showLoading(false);
      showError(err);
    }
  }

  /* =========================================================
     UI State Helpers
     ========================================================= */

  function showLoading(isLoading) {
    dom.loadingState.classList.toggle("hidden", !isLoading);
    if (isLoading) {
      dom.catalogueView.classList.add("hidden");
      dom.seriesView.classList.add("hidden");
      dom.watchView.classList.add("hidden");
    }
  }

  function showError(err) {
    dom.errorState.classList.remove("hidden");
    dom.catalogueView.classList.add("hidden");
    dom.seriesView.classList.add("hidden");
    dom.watchView.classList.add("hidden");
    dom.errorMessage.textContent = err?.message || "Failed to load the required JSON files.";
    const isFileProto = window.location.protocol === "file:";
    dom.errorHint.classList.toggle("hidden", !isFileProto && !String(err?.message).includes("Failed to fetch"));
  }

  function hideError() {
    dom.errorState.classList.add("hidden");
  }

  function populateFacetFilters(items) {
    const genres = new Set();
    const years = new Set();
    const qualities = new Set();

    for (const item of items) {
      for (const g of item.genresList) genres.add(g);
      if (item.year) years.add(item.year);
      if (item.quality) qualities.add(item.quality);
    }

    const sortedGenres = [...genres].sort((a, b) => a.localeCompare(b));
    const sortedYears = [...years].sort((a, b) => b.localeCompare(a));
    const sortedQualities = [...qualities].sort((a, b) => b.localeCompare(a));

    dom.genreFilter.innerHTML = `<option value="">All Genres</option>`;
    for (const g of sortedGenres) {
      const opt = document.createElement("option");
      opt.value = g.toLowerCase();
      opt.textContent = g;
      dom.genreFilter.appendChild(opt);
    }

    dom.yearFilter.innerHTML = `<option value="">All Years</option>`;
    for (const y of sortedYears) {
      const opt = document.createElement("option");
      opt.value = y;
      opt.textContent = y;
      dom.yearFilter.appendChild(opt);
    }

    dom.qualityFilter.innerHTML = `<option value="">All Qualities</option>`;
    for (const q of sortedQualities) {
      const opt = document.createElement("option");
      opt.value = q;
      opt.textContent = q;
      dom.qualityFilter.appendChild(opt);
    }
  }

  function updateCountersUI() {
    const { stats } = state;
    dom.countTabAll.textContent = stats.totalCatalogue;
    dom.countTabMovies.textContent = stats.moviesTotal;
    dom.countTabSeries.textContent = stats.seriesTotal;

    dom.statMoviesCount.textContent = stats.moviesTotal;
    dom.statSeriesCount.textContent = stats.seriesTotal;
    const totalPlayable = stats.moviesAvailable + stats.seriesAvailable;
    const totalUnavailable = stats.moviesUnavailable + stats.moviesReview + stats.seriesUnavailable;
    dom.statPlayableCount.textContent = totalPlayable;

    if (totalUnavailable > 0) {
      dom.statUnavailablePill.classList.remove("hidden");
      dom.statUnavailableCount.textContent = totalUnavailable;
    } else {
      dom.statUnavailablePill.classList.add("hidden");
    }

    dom.footerSummary.textContent =
      `${stats.totalCatalogue} titles (${stats.moviesTotal} movies, ${stats.seriesTotal} series, ${stats.episodesTotal} episodes) • ` +
      `${stats.moviesAvailable} playable movies, ${stats.episodesAvailable} playable episodes`;
  }

  /* =========================================================
     Featured Spotlight Hero
     ========================================================= */

  function renderFeaturedHero(items) {
    const featured =
      items.find((i) => i.title.trim().toLowerCase() === "dark" && i.playdriveStatus === "available" && i.posterUrl) ||
      items.find((i) => i.playdriveStatus === "available" && i.posterUrl && i.quality === "4K") ||
      items.find((i) => i.playdriveStatus === "available" && i.posterUrl) ||
      items[0];

    if (!featured) {
      dom.heroSpotlight.classList.add("hidden");
      return;
    }

    const backdropImage = featured.seriesData?.backdropUrl || featured.posterUrl;
    dom.heroBackdrop.style.backgroundImage = backdropImage ? `url("${backdropImage}")` : "none";
    dom.heroTitle.textContent = featured.title;

    const badgesHtml = [];
    badgesHtml.push(
      featured.type === "movie"
        ? `<span class="badge badge-movie">Movie</span>`
        : `<span class="badge badge-series">Series</span>`
    );
    if (featured.quality) {
      const is4k = featured.quality.toUpperCase() === "4K" ? "is-4k" : "";
      badgesHtml.push(`<span class="badge badge-quality ${is4k}">${escapeHtml(featured.quality)}</span>`);
    }
    if (featured.year) {
      badgesHtml.push(`<span class="badge badge-quality">${escapeHtml(featured.year)}</span>`);
    }
    dom.heroBadges.innerHTML = badgesHtml.join("");

    const metaParts = [];
    if (featured.genresList.length) metaParts.push(featured.genresList.join(" • "));
    if (featured.languagesList.length) metaParts.push(`Audio: ${featured.languagesList.join(", ")}`);
    if (featured.type === "series" && featured.seriesData) {
      metaParts.push(`${featured.seriesData.totalSeasons} Seasons • ${featured.seriesData.totalEpisodes} Episodes`);
    }
    dom.heroMeta.textContent = metaParts.join("  |  ");

    dom.heroActions.innerHTML = "";
    if (featured.type === "movie" && featured.playdriveStatus === "available") {
      const watchBtn = document.createElement("a");
      watchBtn.className = "btn btn-primary";
      watchBtn.href = `#watch/movie/${encodeURIComponent(featured.id)}`;
      watchBtn.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
        <span>Watch Movie</span>
      `;
      watchBtn.addEventListener("click", (e) => {
        e.preventDefault();
        openWatchMovie(featured, true);
      });
      dom.heroActions.appendChild(watchBtn);
    } else if (featured.type === "series") {
      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "btn btn-primary";
      viewBtn.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z"/></svg>
        <span>Browse Seasons &amp; Episodes</span>
      `;
      viewBtn.addEventListener("click", () => openSeriesView(featured));
      dom.heroActions.appendChild(viewBtn);
    }
  }

  /* =========================================================
     Filtering & Catalogue Grid Rendering
     ========================================================= */

  function hasActiveFilters() {
    return Boolean(
      state.searchQuery.trim() ||
        state.activeCategory !== "all" ||
        state.genreFilter ||
        state.yearFilter ||
        state.qualityFilter
    );
  }

  function applyFiltersAndRender(resetPagination = true) {
    if (resetPagination) {
      state.visibleLimit = PAGE_SIZE;
    }

    const q = state.searchQuery.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    state.filteredItems = state.items.filter((item) => {
      if (state.activeCategory !== "all" && item.type !== state.activeCategory) {
        return false;
      }
      if (state.genreFilter && !item.genresList.some((g) => g.toLowerCase() === state.genreFilter)) {
        return false;
      }
      if (state.yearFilter && item.year !== state.yearFilter) {
        return false;
      }
      if (state.qualityFilter && item.quality !== state.qualityFilter) {
        return false;
      }
      if (tokens.length && !tokens.every((token) => item.searchBlob.includes(token))) {
        return false;
      }
      return true;
    });

    const filtersActive = hasActiveFilters();
    dom.heroSpotlight.classList.toggle("hidden", filtersActive);
    dom.resetFiltersBtn.classList.toggle("hidden", !filtersActive);

    renderCatalogueGrid();
  }

  function renderCatalogueGrid(appendFrom = 0) {
    const total = state.filteredItems.length;
    const clampedLimit = Math.min(state.visibleLimit, total);

    if (appendFrom === 0) {
      dom.catalogueGrid.innerHTML = "";
    }

    if (total === 0) {
      dom.noResultsState.classList.remove("hidden");
      dom.paginationBar.classList.add("hidden");
      dom.resultsSummary.textContent = "Showing 0 titles";
      dom.noResultsText.textContent = state.searchQuery
        ? `No movies or series matched "${state.searchQuery}". Try another title, genre, or reset filters.`
        : "No movies or series matched the selected filters.";
      return;
    }

    dom.noResultsState.classList.add("hidden");
    dom.resultsSummary.textContent =
      clampedLimit < total
        ? `Showing ${clampedLimit} of ${total} matching titles`
        : `Showing all ${total} ${total === 1 ? "title" : "titles"}`;

    const slice = state.filteredItems.slice(appendFrom, clampedLimit);
    const fragment = document.createDocumentFragment();
    for (const item of slice) {
      fragment.appendChild(createMediaCard(item));
    }
    dom.catalogueGrid.appendChild(fragment);

    if (clampedLimit < total) {
      dom.paginationBar.classList.remove("hidden");
      dom.paginationInfo.textContent = `Loaded ${clampedLimit} of ${total} titles`;
    } else {
      dom.paginationBar.classList.add("hidden");
    }
  }

  function createMediaCard(item) {
    const isMovie = item.type === "movie";
    const isPlayableMovie = isMovie && item.playdriveStatus === "available" && Boolean(item.playdriveUrl);
    const isSeries = !isMovie;

    // Playable movies open in the same tab inside the Watch screen so users (especially on mobile)
    // stay in the same tab with Back and Home buttons.
    const card = isPlayableMovie ? document.createElement("a") : document.createElement("article");
    card.className = "media-card";

    if (isPlayableMovie) {
      card.href = `#watch/movie/${encodeURIComponent(item.id)}`;
      card.classList.add("is-playable");
      card.setAttribute("aria-label", `Watch ${item.title}`);
      card.addEventListener("click", (e) => {
        e.preventDefault();
        openWatchMovie(item, true);
      });
    } else if (isSeries) {
      card.classList.add("is-series");
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Open ${item.title} episodes`);
      const handleOpen = () => openSeriesView(item);
      card.addEventListener("click", handleOpen);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleOpen();
        }
      });
    } else {
      card.classList.add("is-unavailable");
    }

    const posterWrap = document.createElement("div");
    posterWrap.className = "poster-wrap";

    if (item.posterUrl) {
      const img = document.createElement("img");
      img.className = "poster-img";
      img.src = item.posterUrl;
      img.alt = `${item.title} poster`;
      img.loading = "lazy";
      img.decoding = "async";
      img.addEventListener("error", () => {
        img.remove();
        posterWrap.insertBefore(createPosterFallback(item.title), posterWrap.firstChild);
      });
      posterWrap.appendChild(img);
    } else {
      posterWrap.appendChild(createPosterFallback(item.title));
    }

    const topBadges = document.createElement("div");
    topBadges.className = "card-top-badges";
    const typeBadge = `<span class="badge ${isMovie ? "badge-movie" : "badge-series"}">${isMovie ? "Movie" : "Series"}</span>`;
    const qualClass = item.quality.toUpperCase() === "4K" ? "is-4k" : "";
    const qualityBadge = item.quality ? `<span class="badge badge-quality ${qualClass}">${escapeHtml(item.quality)}</span>` : "";
    topBadges.innerHTML = `${typeBadge}${qualityBadge}`;
    posterWrap.appendChild(topBadges);

    if (item.playdriveStatus === "unavailable") {
      const unavailBadge = document.createElement("span");
      unavailBadge.className = "badge badge-unavailable";
      unavailBadge.textContent = "Unavailable";
      posterWrap.appendChild(unavailBadge);
    } else if (item.playdriveStatus === "review_needed") {
      const reviewBadge = document.createElement("span");
      reviewBadge.className = "badge badge-review";
      reviewBadge.textContent = "Review Needed";
      posterWrap.appendChild(reviewBadge);
    }

    if (isPlayableMovie || isSeries) {
      const overlay = document.createElement("div");
      overlay.className = "card-hover-overlay";
      overlay.innerHTML = isPlayableMovie
        ? `<span class="play-pill"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>Watch Now</span>`
        : `<span class="play-pill"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z"/></svg>View Episodes</span>`;
      posterWrap.appendChild(overlay);
    }

    const body = document.createElement("div");
    body.className = "card-body";

    const titleEl = document.createElement("h3");
    titleEl.className = "card-title";
    titleEl.textContent = item.title;
    body.appendChild(titleEl);

    const metaLine = document.createElement("div");
    metaLine.className = "card-meta-line";
    const yearSpan = document.createElement("span");
    yearSpan.textContent = item.year || "Year N/A";
    const rightMetaSpan = document.createElement("span");
    if (isSeries && item.seriesData) {
      rightMetaSpan.textContent = `${item.seriesData.totalSeasons}S • ${item.seriesData.totalEpisodes} Ep`;
    } else if (item.languagesList.length) {
      rightMetaSpan.textContent = item.languagesList.slice(0, 2).join(", ");
    }
    metaLine.appendChild(yearSpan);
    metaLine.appendChild(rightMetaSpan);
    body.appendChild(metaLine);

    if (item.genresList.length) {
      const genresEl = document.createElement("p");
      genresEl.className = "card-genres";
      genresEl.textContent = item.genresList.join(" • ");
      body.appendChild(genresEl);
    }

    card.appendChild(posterWrap);
    card.appendChild(body);
    return card;
  }

  function createPosterFallback(title) {
    const fallback = document.createElement("div");
    fallback.className = "poster-fallback";
    fallback.textContent = title;
    return fallback;
  }

  /* =========================================================
     Series Details & Episode Browser View
     ========================================================= */

  function stopPlayer() {
    if (dom.playerIframe && dom.playerIframe.src !== "about:blank") {
      dom.playerIframe.src = "about:blank";
    }
    state.currentWatch = null;
  }

  function openSeriesView(seriesItem, pushHistory = true) {
    if (!seriesItem) return;

    stopPlayer();
    if (dom.catalogueView && !dom.catalogueView.classList.contains("hidden")) {
      state.savedScrollY = window.scrollY;
    }
    state.currentSeriesItem = seriesItem;

    const seasons = seriesItem.seriesData?.seasons || [];
    if (!seasons.some((s) => s.seasonNumber === state.activeSeasonNumber)) {
      state.activeSeasonNumber = seasons.length ? seasons[0].seasonNumber : null;
    }

    if (pushHistory) {
      const targetHash = `#series/${encodeURIComponent(seriesItem.id)}`;
      if (window.location.hash !== targetHash) {
        history.pushState({ view: "series", id: seriesItem.id }, "", targetHash);
      }
    }

    renderSeriesDetails(seriesItem);

    dom.catalogueView.classList.add("hidden");
    dom.watchView.classList.add("hidden");
    dom.seriesView.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function showHomeCatalogue(updateHash = true) {
    stopPlayer();
    state.currentSeriesItem = null;
    dom.seriesView.classList.add("hidden");
    dom.watchView.classList.add("hidden");
    dom.catalogueView.classList.remove("hidden");

    if (updateHash && window.location.hash && window.location.hash !== "#home") {
      history.pushState({ view: "home" }, "", "#home");
    }

    window.scrollTo({ top: state.savedScrollY || 0, behavior: "instant" });
  }

  function openWatchMovie(movieItem, pushHistory = true) {
    if (!movieItem || movieItem.playdriveStatus !== "available" || !movieItem.playdriveUrl) return;

    if (!dom.catalogueView.classList.contains("hidden")) {
      state.savedScrollY = window.scrollY;
    }

    state.currentWatch = { kind: "movie", item: movieItem };

    if (pushHistory) {
      const targetHash = `#watch/movie/${encodeURIComponent(movieItem.id)}`;
      if (window.location.hash !== targetHash) {
        history.pushState({ view: "watch-movie", id: movieItem.id }, "", targetHash);
      }
    }

    dom.watchBackLabel.textContent = "Back to Home";
    dom.watchDirectLink.href = movieItem.playdriveUrl;
    dom.playerIframe.src = movieItem.playdriveUrl;

    const badges = [`<span class="badge badge-movie">Movie</span>`];
    if (movieItem.quality) {
      const is4k = movieItem.quality.toUpperCase() === "4K" ? "is-4k" : "";
      badges.push(`<span class="badge badge-quality ${is4k}">${escapeHtml(movieItem.quality)}</span>`);
    }
    if (movieItem.year) {
      badges.push(`<span class="badge badge-quality">${escapeHtml(movieItem.year)}</span>`);
    }
    dom.watchBadges.innerHTML = badges.join("");
    dom.watchTitle.textContent = movieItem.title;

    const metaParts = [];
    if (movieItem.genresList.length) metaParts.push(movieItem.genresList.join(" • "));
    if (movieItem.languagesList.length) metaParts.push(`Audio: ${movieItem.languagesList.join(", ")}`);
    dom.watchMeta.textContent = metaParts.join("  |  ");

    dom.watchEpisodeNav.classList.add("hidden");
    dom.watchDescription.classList.add("hidden");
    dom.watchDescription.textContent = "";

    dom.catalogueView.classList.add("hidden");
    dom.seriesView.classList.add("hidden");
    dom.watchView.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function openWatchEpisode(seriesItem, ep, pushHistory = true) {
    if (!seriesItem || !ep || ep.playdriveStatus !== "available" || !ep.playdriveUrl) return;

    state.currentSeriesItem = seriesItem;
    state.activeSeasonNumber = ep.seasonNumber;
    state.currentWatch = {
      kind: "episode",
      item: seriesItem,
      seasonNumber: ep.seasonNumber,
      episodeNumber: ep.episodeNumber
    };

    if (pushHistory) {
      const targetHash = `#watch/series/${encodeURIComponent(seriesItem.id)}/${ep.seasonNumber}/${ep.episodeNumber}`;
      if (window.location.hash !== targetHash) {
        history.pushState(
          { view: "watch-episode", id: seriesItem.id, s: ep.seasonNumber, e: ep.episodeNumber },
          "",
          targetHash
        );
      }
    }

    const epLabel = `S${String(ep.seasonNumber).padStart(2, "0")}E${String(ep.episodeNumber).padStart(2, "0")}`;
    dom.watchBackLabel.textContent = "Back to Episodes";
    dom.watchDirectLink.href = ep.playdriveUrl;
    dom.playerIframe.src = ep.playdriveUrl;

    const badges = [
      `<span class="badge badge-series">Series</span>`,
      `<span class="badge badge-quality">${escapeHtml(epLabel)}</span>`
    ];
    if (ep.duration) badges.push(`<span class="badge badge-quality">${escapeHtml(ep.duration)}</span>`);
    if (seriesItem.quality) badges.push(`<span class="badge badge-quality">${escapeHtml(seriesItem.quality)}</span>`);
    dom.watchBadges.innerHTML = badges.join("");

    dom.watchTitle.textContent = `${seriesItem.title} — ${ep.title}`;

    const metaParts = [`Season ${ep.seasonNumber}, Episode ${ep.episodeNumber}`];
    if (seriesItem.genresList.length) metaParts.push(seriesItem.genresList.join(" • "));
    if (seriesItem.languagesList.length) metaParts.push(`Audio: ${seriesItem.languagesList.join(", ")}`);
    dom.watchMeta.textContent = metaParts.join("  |  ");

    if (ep.description) {
      dom.watchDescription.textContent = ep.description;
      dom.watchDescription.classList.remove("hidden");
    } else {
      dom.watchDescription.textContent = "";
      dom.watchDescription.classList.add("hidden");
    }

    // Configure Prev / Next Episode buttons within the series
    const flatEpisodes = [];
    for (const s of seriesItem.seriesData?.seasons || []) {
      for (const candidate of s.episodes) {
        if (candidate.playdriveStatus === "available" && candidate.playdriveUrl) {
          flatEpisodes.push(candidate);
        }
      }
    }
    const idx = flatEpisodes.findIndex(
      (c) => c.seasonNumber === ep.seasonNumber && c.episodeNumber === ep.episodeNumber
    );
    const prevEp = idx > 0 ? flatEpisodes[idx - 1] : null;
    const nextEp = idx !== -1 && idx < flatEpisodes.length - 1 ? flatEpisodes[idx + 1] : null;

    dom.watchEpisodeNav.classList.toggle("hidden", !prevEp && !nextEp);
    dom.watchPrevEpBtn.disabled = !prevEp;
    dom.watchNextEpBtn.disabled = !nextEp;
    dom.watchPrevEpBtn.onclick = prevEp ? () => openWatchEpisode(seriesItem, prevEp, true) : null;
    dom.watchNextEpBtn.onclick = nextEp ? () => openWatchEpisode(seriesItem, nextEp, true) : null;

    dom.catalogueView.classList.add("hidden");
    dom.seriesView.classList.add("hidden");
    dom.watchView.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function renderSeriesDetails(item) {
    const seriesBg = item.seriesData?.backdropUrl || item.posterUrl;
    dom.seriesBackdrop.style.backgroundImage = seriesBg ? `url("${seriesBg}")` : "none";
    dom.seriesPoster.src = item.posterUrl || "";
    dom.seriesPoster.alt = `${item.title} poster`;
    dom.seriesTitle.textContent = item.title;

    const badges = [`<span class="badge badge-series">Series</span>`];
    if (item.quality) {
      const is4k = item.quality.toUpperCase() === "4K" ? "is-4k" : "";
      badges.push(`<span class="badge badge-quality ${is4k}">${escapeHtml(item.quality)}</span>`);
    }
    if (item.year) {
      badges.push(`<span class="badge badge-quality">${escapeHtml(item.year)}</span>`);
    }
    dom.seriesBadges.innerHTML = badges.join("");

    const metaItems = [];
    if (item.genresList.length) metaItems.push(`<span class="series-meta-item">${escapeHtml(item.genresList.join(" • "))}</span>`);
    if (item.languagesList.length) metaItems.push(`<span class="series-meta-item">Audio: ${escapeHtml(item.languagesList.join(", "))}</span>`);
    dom.seriesMetaRow.innerHTML = metaItems.join("");

    dom.seriesDescription.textContent = item.seriesData?.description || "Select a season below to browse and stream episodes on Playdrive.";

    const sData = item.seriesData;
    if (sData) {
      dom.seriesStatsRow.innerHTML = `
        <div class="stat-pill"><span class="stat-label">Seasons</span><strong class="stat-value">${sData.totalSeasons}</strong></div>
        <div class="stat-pill"><span class="stat-label">Episodes</span><strong class="stat-value">${sData.totalEpisodes}</strong></div>
        <div class="stat-pill"><span class="stat-label">Playable</span><strong class="stat-value stat-accent">${sData.availableEpisodes}</strong></div>
      `;
    } else {
      dom.seriesStatsRow.innerHTML = `<div class="stat-pill"><span class="stat-label">Status</span><strong class="stat-value stat-muted">Unavailable</strong></div>`;
    }

    renderSeasonSelectorAndEpisodes();
  }

  function renderSeasonSelectorAndEpisodes() {
    const sData = state.currentSeriesItem?.seriesData;
    dom.seasonSelector.innerHTML = "";
    dom.episodeList.innerHTML = "";

    if (!sData || !sData.seasons.length) {
      dom.seasonEpisodeCount.textContent = "0 episodes";
      dom.episodeList.innerHTML = `
        <div class="no-results-card" style="margin: 12px auto;">
          <h3>No episodes available</h3>
          <p>Episode Playdrive links were not found for this series.</p>
        </div>
      `;
      return;
    }

    for (const season of sData.seasons) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `season-pill ${season.seasonNumber === state.activeSeasonNumber ? "active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(season.seasonNumber === state.activeSeasonNumber));
      btn.textContent = `Season ${season.seasonNumber} (${season.episodes.length})`;
      btn.addEventListener("click", () => {
        state.activeSeasonNumber = season.seasonNumber;
        renderSeasonSelectorAndEpisodes();
      });
      dom.seasonSelector.appendChild(btn);
    }

    const activeSeason =
      sData.seasons.find((s) => s.seasonNumber === state.activeSeasonNumber) || sData.seasons[0];

    dom.seasonEpisodeCount.textContent = `Season ${activeSeason.seasonNumber} • ${activeSeason.episodes.length} ${
      activeSeason.episodes.length === 1 ? "episode" : "episodes"
    }`;

    const fragment = document.createDocumentFragment();
    for (const ep of activeSeason.episodes) {
      fragment.appendChild(createEpisodeCard(ep));
    }
    dom.episodeList.appendChild(fragment);
  }

  function createEpisodeCard(ep) {
    const isAvailable = ep.playdriveStatus === "available" && Boolean(ep.playdriveUrl);
    const card = document.createElement("article");
    card.className = `episode-card ${isAvailable ? "is-playable" : "is-unavailable"}`;

    const epLabel = `S${String(ep.seasonNumber).padStart(2, "0")}E${String(ep.episodeNumber).padStart(2, "0")}`;

    const thumbWrap = document.createElement("div");
    thumbWrap.className = "episode-thumb-wrap";
    if (ep.thumbnailUrl) {
      const img = document.createElement("img");
      img.className = "episode-thumb";
      img.src = ep.thumbnailUrl;
      img.alt = `${epLabel} thumbnail`;
      img.loading = "lazy";
      img.addEventListener("error", () => {
        if (state.currentSeriesItem?.posterUrl && img.src !== state.currentSeriesItem.posterUrl) {
          img.src = state.currentSeriesItem.posterUrl;
        } else {
          img.remove();
        }
      });
      thumbWrap.appendChild(img);
    }

    const numBadge = document.createElement("span");
    numBadge.className = "episode-num-badge";
    numBadge.textContent = epLabel;
    thumbWrap.appendChild(numBadge);

    if (ep.duration) {
      const durBadge = document.createElement("span");
      durBadge.className = "episode-duration-badge";
      durBadge.textContent = ep.duration;
      thumbWrap.appendChild(durBadge);
    }

    const details = document.createElement("div");
    details.className = "episode-details";

    const titleEl = document.createElement("h3");
    titleEl.className = "episode-title";
    titleEl.textContent = `${ep.episodeNumber}. ${ep.title}`;
    details.appendChild(titleEl);

    if (ep.description) {
      const descEl = document.createElement("p");
      descEl.className = "episode-desc";
      descEl.textContent = ep.description;
      details.appendChild(descEl);
    }

    const actionWrap = document.createElement("div");
    actionWrap.className = "episode-action";

    if (isAvailable) {
      const watchBtn = document.createElement("a");
      watchBtn.className = "btn btn-primary btn-sm";
      watchBtn.href = `#watch/series/${encodeURIComponent(state.currentSeriesItem.id)}/${ep.seasonNumber}/${ep.episodeNumber}`;
      watchBtn.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
        <span>Watch Episode</span>
      `;
      watchBtn.addEventListener("click", (e) => {
        e.preventDefault();
        openWatchEpisode(state.currentSeriesItem, ep, true);
      });
      actionWrap.appendChild(watchBtn);
    } else {
      const unavail = document.createElement("span");
      unavail.className = "episode-unavailable-pill";
      unavail.textContent = ep.playdriveStatus === "review_needed" ? "Needs Review" : "Unavailable";
      actionWrap.appendChild(unavail);
    }

    card.appendChild(thumbWrap);
    card.appendChild(details);
    card.appendChild(actionWrap);
    return card;
  }

  /* =========================================================
     Routing & Event Listeners
     ========================================================= */

  function handleHashRoute() {
    const hash = window.location.hash || "";

    if (hash.startsWith("#watch/movie/")) {
      const id = decodeURIComponent(hash.slice("#watch/movie/".length));
      const matched = state.moviesById.get(id);
      if (matched && matched.playdriveStatus === "available") {
        openWatchMovie(matched, false);
        return;
      }
    }

    if (hash.startsWith("#watch/series/")) {
      const rest = hash.slice("#watch/series/".length).split("/");
      if (rest.length >= 3) {
        const id = decodeURIComponent(rest[0]);
        const sNum = Number(rest[1]);
        const eNum = Number(rest[2]);
        const matchedSeries = state.seriesById.get(id);
        const season = matchedSeries?.seriesData?.seasons?.find((s) => s.seasonNumber === sNum);
        const ep = season?.episodes?.find((x) => x.episodeNumber === eNum);
        if (matchedSeries && ep && ep.playdriveStatus === "available") {
          openWatchEpisode(matchedSeries, ep, false);
          return;
        }
      }
    }

    if (hash.startsWith("#series/")) {
      const id = decodeURIComponent(hash.slice("#series/".length));
      const matched = state.seriesById.get(id);
      if (matched) {
        openSeriesView(matched, false);
        return;
      }
    }

    if (!dom.loadingState.classList.contains("hidden") || !dom.errorState.classList.contains("hidden")) {
      return;
    }
    showHomeCatalogue(false);
  }

  function resetAllFilters() {
    state.activeCategory = "all";
    state.searchQuery = "";
    state.genreFilter = "";
    state.yearFilter = "";
    state.qualityFilter = "";

    dom.searchInput.value = "";
    dom.clearSearchBtn.classList.add("hidden");
    dom.genreFilter.value = "";
    dom.yearFilter.value = "";
    dom.qualityFilter.value = "";

    for (const btn of dom.categoryTabs.querySelectorAll(".tab-btn")) {
      btn.classList.toggle("active", btn.dataset.category === "all");
    }

    applyFiltersAndRender(true);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function bindEvents() {
    dom.brandLogo.addEventListener("click", (e) => {
      e.preventDefault();
      state.savedScrollY = 0;
      showHomeCatalogue(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    dom.navHomeBtn.addEventListener("click", () => {
      state.savedScrollY = 0;
      showHomeCatalogue(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    dom.categoryTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      const category = btn.dataset.category;
      if (!category) return;

      state.activeCategory = category;
      for (const tab of dom.categoryTabs.querySelectorAll(".tab-btn")) {
        tab.classList.toggle("active", tab === btn);
      }

      if (!dom.seriesView.classList.contains("hidden") || !dom.watchView.classList.contains("hidden")) {
        showHomeCatalogue(true);
      }
      applyFiltersAndRender(true);
    });

    let searchDebounceTimer = null;
    dom.searchInput.addEventListener("input", () => {
      state.searchQuery = dom.searchInput.value;
      dom.clearSearchBtn.classList.toggle("hidden", !state.searchQuery);

      if (!dom.seriesView.classList.contains("hidden") || !dom.watchView.classList.contains("hidden")) {
        showHomeCatalogue(true);
      }
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        applyFiltersAndRender(true);
      }, 120);
    });

    dom.clearSearchBtn.addEventListener("click", () => {
      state.searchQuery = "";
      dom.searchInput.value = "";
      dom.clearSearchBtn.classList.add("hidden");
      dom.searchInput.focus();
      applyFiltersAndRender(true);
    });

    dom.genreFilter.addEventListener("change", () => {
      state.genreFilter = dom.genreFilter.value;
      applyFiltersAndRender(true);
    });

    dom.yearFilter.addEventListener("change", () => {
      state.yearFilter = dom.yearFilter.value;
      applyFiltersAndRender(true);
    });

    dom.qualityFilter.addEventListener("change", () => {
      state.qualityFilter = dom.qualityFilter.value;
      applyFiltersAndRender(true);
    });

    dom.resetFiltersBtn.addEventListener("click", resetAllFilters);
    dom.noResultsResetBtn.addEventListener("click", resetAllFilters);

    dom.loadMoreBtn.addEventListener("click", () => {
      const prevCount = Math.min(state.visibleLimit, state.filteredItems.length);
      state.visibleLimit += PAGE_SIZE;
      renderCatalogueGrid(prevCount);
    });

    dom.showAllBtn.addEventListener("click", () => {
      const prevCount = Math.min(state.visibleLimit, state.filteredItems.length);
      state.visibleLimit = state.filteredItems.length;
      renderCatalogueGrid(prevCount);
    });

    dom.seriesBackBtn.addEventListener("click", () => {
      if (window.history.length > 1 && window.location.hash.startsWith("#series/")) {
        history.back();
      } else {
        showHomeCatalogue(true);
      }
    });

    dom.seriesHomeBtn.addEventListener("click", () => {
      state.savedScrollY = 0;
      showHomeCatalogue(true);
    });

    dom.watchBackBtn.addEventListener("click", () => {
      const current = state.currentWatch;
      if (current?.kind === "episode" && current.item) {
        openSeriesView(current.item, true);
      } else {
        showHomeCatalogue(true);
      }
    });

    dom.watchHomeBtn.addEventListener("click", () => {
      state.savedScrollY = 0;
      showHomeCatalogue(true);
    });

    dom.retryLoadBtn.addEventListener("click", loadAllData);

    dom.backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    window.addEventListener("hashchange", handleHashRoute);

    // Quick '/' shortcut to focus search bar
    window.addEventListener("keydown", (e) => {
      if (
        e.key === "/" &&
        document.activeElement !== dom.searchInput &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        dom.searchInput.focus();
      }
    });
  }

  // Initialize
  bindEvents();
  loadAllData();
})();
