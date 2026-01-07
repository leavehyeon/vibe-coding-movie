// ============================================
// 전역 변수 및 설정
// ============================================
const API_KEY = '577f2fd76197b1bfbb72950df457f3c2';
const API_BASE_URL = 'https://api.themoviedb.org/3';
const LANGUAGE = 'ko-KR';

// 이미지 구성 정보 (configuration API에서 가져옴)
let imageConfig = {
    baseUrl: 'https://image.tmdb.org/t/p/',
    posterSize: 'w500',
    profileSize: 'w185'
};

// 현재 상태
let currentPage = 1;
let totalPages = 1;
let currentQuery = '';
let currentGenreId = '';
let movies = [];
let genres = [];
let isFavoritesView = false; // 즐겨찾기 뷰 상태

// 홈 화면 상태 저장 (즐겨찾기 뷰로 전환 시 이전 상태를 복원하기 위해)
let savedHomeState = {
    page: 1,
    query: '',
    genreId: ''
};

// DOM 요소
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const clearBtn = document.getElementById('clearBtn');
const genreFilter = document.getElementById('genreFilter');
const favoritesToggle = document.getElementById('favoritesToggle');
const moviesGrid = document.getElementById('moviesGrid');
const loading = document.getElementById('loading');
const pagination = document.getElementById('pagination');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const pageInfo = document.getElementById('pageInfo');
const noResults = document.getElementById('noResults');
const emptyFavorites = document.getElementById('emptyFavorites');
const movieModal = document.getElementById('movieModal');
const modalBody = document.getElementById('modalBody');
const closeModal = document.getElementById('closeModal');

// ============================================
// 유틸리티 함수
// ============================================

/**
 * API 요청을 수행하는 범용 함수
 * @param {string} endpoint - API 엔드포인트
 * @param {Object} params - 쿼리 파라미터
 * @returns {Promise} API 응답 데이터
 */
async function fetchAPI(endpoint, params = {}) {
    const queryParams = new URLSearchParams({
        api_key: API_KEY,
        language: LANGUAGE,
        ...params
    });
    
    const url = `${API_BASE_URL}${endpoint}?${queryParams}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`API 요청 실패: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('API 요청 오류:', error);
        throw error;
    }
}

/**
 * 포스터 이미지 URL 생성
 * @param {string|null} posterPath - 포스터 경로
 * @returns {string} 완전한 이미지 URL
 */
function getPosterUrl(posterPath) {
    if (!posterPath) {
        return 'https://via.placeholder.com/500x750?text=No+Image';
    }
    return `${imageConfig.baseUrl}${imageConfig.posterSize}${posterPath}`;
}

/**
 * 프로필 이미지 URL 생성
 * @param {string|null} profilePath - 프로필 경로
 * @returns {string} 완전한 이미지 URL
 */
function getProfileUrl(profilePath) {
    if (!profilePath) {
        return 'https://via.placeholder.com/185x278?text=No+Image';
    }
    return `${imageConfig.baseUrl}${imageConfig.profileSize}${profilePath}`;
}

/**
 * 평점을 별점으로 변환 (10점 만점 기준)
 * @param {number} rating - 평점
 * @returns {string} 별점 문자열
 */
function getRatingStars(rating) {
    const stars = Math.round(rating / 2); // 10점 만점을 5점 만점으로 변환
    return '⭐'.repeat(stars) + '☆'.repeat(5 - stars);
}

/**
 * 날짜 포맷팅 (YYYY-MM-DD -> YYYY년 MM월 DD일)
 * @param {string} dateString - 날짜 문자열
 * @returns {string} 포맷된 날짜
 */
function formatDate(dateString) {
    if (!dateString) return '정보 없음';
    const date = new Date(dateString);
    return `${date.getFullYear()}년 ${String(date.getMonth() + 1).padStart(2, '0')}월 ${String(date.getDate()).padStart(2, '0')}일`;
}

/**
 * 러닝타임 포맷팅 (분 -> 시간 분)
 * @param {number} minutes - 분
 * @returns {string} 포맷된 러닝타임
 */
function formatRuntime(minutes) {
    if (!minutes) return '정보 없음';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
        return `${hours}시간 ${mins}분`;
    }
    return `${mins}분`;
}

/**
 * 즐겨찾기 목록 가져오기 (localStorage)
 * @returns {Array} 즐겨찾기 영화 ID 배열
 */
function getFavorites() {
    const favorites = localStorage.getItem('movieFavorites');
    return favorites ? JSON.parse(favorites) : [];
}

/**
 * 즐겨찾기 저장하기 (localStorage)
 * @param {Array} favorites - 즐겨찾기 영화 ID 배열
 */
function saveFavorites(favorites) {
    localStorage.setItem('movieFavorites', JSON.stringify(favorites));
}

/**
 * 즐겨찾기 토글
 * @param {number} movieId - 영화 ID
 */
function toggleFavorite(movieId) {
    const favorites = getFavorites();
    const index = favorites.indexOf(movieId);
    
    if (index > -1) {
        favorites.splice(index, 1);
    } else {
        favorites.push(movieId);
    }
    
    saveFavorites(favorites);
    updateFavoriteButtons();
    
    // 즐겨찾기 뷰일 경우 즉시 제거
    if (isFavoritesView && index > -1) {
        // 즐겨찾기에서 제거된 경우
        const card = document.querySelector(`.movie-card[data-movie-id="${movieId}"]`);
        if (card) {
            card.remove();
            // 즐겨찾기 목록이 비었는지 확인
            checkEmptyFavorites();
        }
    }
}

/**
 * 즐겨찾기 버튼 상태 업데이트
 */
function updateFavoriteButtons() {
    const favorites = getFavorites();
    document.querySelectorAll('.favorite-btn').forEach(btn => {
        const movieId = parseInt(btn.dataset.movieId);
        if (favorites.includes(movieId)) {
            btn.classList.add('active');
            btn.setAttribute('aria-label', '즐겨찾기에서 제거');
            btn.textContent = '★';
        } else {
            btn.classList.remove('active');
            btn.setAttribute('aria-label', '즐겨찾기에 추가');
            btn.textContent = '☆';
        }
    });
}

/**
 * 즐겨찾기 영화 표시
 * 즐겨찾기 뷰에서는 페이지네이션이 필요 없으므로 항상 숨김 처리
 */
function displayFavorites() {
    const favorites = getFavorites();
    
    // 즐겨찾기 뷰에서는 페이지네이션 항상 숨김
    pagination.style.display = 'none';
    
    if (favorites.length === 0) {
        showEmptyFavorites();
        return;
    }
    
    hideEmptyFavorites();
    hideNoResults();
    
    // 즐겨찾기 영화 ID로 상세 정보 가져오기
    showLoading(true);
    moviesGrid.innerHTML = '';
    
    // 각 즐겨찾기 영화의 상세 정보를 가져와서 표시
    Promise.all(
        favorites.map(movieId => 
            fetchAPI(`/movie/${movieId}`)
                .then(data => data)
                .catch(error => {
                    console.error(`영화 ${movieId} 정보 가져오기 실패:`, error);
                    return null;
                })
        )
    ).then(movieDetails => {
        const validMovies = movieDetails.filter(movie => movie !== null);
        
        if (validMovies.length === 0) {
            showEmptyFavorites();
        } else {
            displayMovies(validMovies);
        }
        
        updateFavoriteButtons();
        // 즐겨찾기 뷰에서는 페이지네이션 숨김 (명시적으로 다시 확인)
        pagination.style.display = 'none';
    }).catch(error => {
        console.error('즐겨찾기 영화 가져오기 실패:', error);
        showError('즐겨찾기 영화를 불러오는 중 오류가 발생했습니다.');
    }).finally(() => {
        showLoading(false);
    });
}

/**
 * 즐겨찾기 비어있음 메시지 표시/숨김
 */
function showEmptyFavorites() {
    emptyFavorites.style.display = 'block';
    moviesGrid.innerHTML = '';
    pagination.style.display = 'none';
}

function hideEmptyFavorites() {
    emptyFavorites.style.display = 'none';
}

/**
 * 즐겨찾기 비어있는지 확인
 */
function checkEmptyFavorites() {
    const favorites = getFavorites();
    if (favorites.length === 0) {
        showEmptyFavorites();
    }
}

// ============================================
// API 호출 함수
// ============================================

/**
 * 이미지 구성 정보 가져오기
 */
async function fetchImageConfig() {
    try {
        const data = await fetchAPI('/configuration');
        imageConfig.baseUrl = data.images.base_url;
        imageConfig.posterSize = data.images.poster_sizes.find(size => size === 'w500') || data.images.poster_sizes[data.images.poster_sizes.length - 1];
        imageConfig.profileSize = data.images.profile_sizes.find(size => size === 'w185') || data.images.profile_sizes[data.images.profile_sizes.length - 1];
    } catch (error) {
        console.error('이미지 구성 정보 가져오기 실패:', error);
        // 기본값 사용
    }
}

/**
 * 장르 목록 가져오기
 */
async function fetchGenres() {
    try {
        const data = await fetchAPI('/genre/movie/list');
        genres = data.genres;
        
        // 장르 필터 드롭다운 채우기
        genreFilter.innerHTML = '<option value="">모든 장르</option>';
        genres.forEach(genre => {
            const option = document.createElement('option');
            option.value = genre.id;
            option.textContent = genre.name;
            genreFilter.appendChild(option);
        });
    } catch (error) {
        console.error('장르 목록 가져오기 실패:', error);
    }
}

/**
 * 인기 영화 가져오기
 * @param {number} page - 페이지 번호
 * @param {number} genreId - 장르 ID (선택사항)
 */
async function fetchPopularMovies(page = 1, genreId = '') {
    try {
        showLoading(true);
        hideNoResults();
        
        let data;
        if (genreId) {
            // 장르 필터가 있으면 discover API 사용
            data = await fetchAPI('/discover/movie', {
                page: page,
                with_genres: genreId,
                sort_by: 'popularity.desc'
            });
        } else {
            // 기본은 popular API 사용
            data = await fetchAPI('/movie/popular', {
                page: page
            });
        }
        
        movies = data.results;
        currentPage = data.page;
        totalPages = data.total_pages;
        
        // 홈 화면 상태 저장 (즐겨찾기 뷰로 전환 시 복원용)
        // 즐겨찾기 뷰가 아닐 때만 저장 (즐겨찾기에서 홈으로 돌아올 때는 저장하지 않음)
        if (!isFavoritesView) {
            savedHomeState.page = currentPage;
            savedHomeState.query = currentQuery;
            savedHomeState.genreId = currentGenreId;
        }
        
        displayMovies(movies);
        updatePagination();
        updateFavoriteButtons();
    } catch (error) {
        console.error('인기 영화 가져오기 실패:', error);
        showError('영화를 불러오는 중 오류가 발생했습니다.');
    } finally {
        showLoading(false);
    }
}

/**
 * 영화 검색
 * @param {string} query - 검색어
 * @param {number} page - 페이지 번호
 */
async function searchMovies(query, page = 1) {
    if (!query.trim()) {
        fetchPopularMovies(currentPage, currentGenreId);
        return;
    }
    
    try {
        showLoading(true);
        hideNoResults();
        
        const data = await fetchAPI('/search/movie', {
            query: query,
            page: page,
            include_adult: false
        });
        
        movies = data.results;
        currentPage = data.page;
        totalPages = data.total_pages;
        
        // 홈 화면 상태 저장 (즐겨찾기 뷰로 전환 시 복원용)
        // 즐겨찾기 뷰가 아닐 때만 저장 (즐겨찾기에서 홈으로 돌아올 때는 저장하지 않음)
        if (!isFavoritesView) {
            savedHomeState.page = currentPage;
            savedHomeState.query = currentQuery;
            savedHomeState.genreId = currentGenreId;
        }
        
        if (movies.length === 0) {
            showNoResults();
        } else {
            displayMovies(movies);
        }
        
        updatePagination();
        updateFavoriteButtons();
    } catch (error) {
        console.error('영화 검색 실패:', error);
        showError('검색 중 오류가 발생했습니다.');
    } finally {
        showLoading(false);
    }
}

/**
 * 영화 상세 정보 가져오기
 * @param {number} movieId - 영화 ID
 */
async function fetchMovieDetails(movieId) {
    try {
        showLoading(true);
        
        const data = await fetchAPI(`/movie/${movieId}`, {
            append_to_response: 'credits'
        });
        
        displayMovieModal(data);
    } catch (error) {
        console.error('영화 상세 정보 가져오기 실패:', error);
        showError('영화 상세 정보를 불러오는 중 오류가 발생했습니다.');
    } finally {
        showLoading(false);
    }
}

// ============================================
// UI 업데이트 함수
// ============================================

/**
 * 영화 목록 표시
 * @param {Array} moviesList - 영화 배열
 */
function displayMovies(moviesList) {
    moviesGrid.innerHTML = '';
    
    moviesList.forEach(movie => {
        const card = createMovieCard(movie);
        moviesGrid.appendChild(card);
    });
}

/**
 * 영화 카드 생성
 * @param {Object} movie - 영화 객체
 * @returns {HTMLElement} 영화 카드 요소
 */
function createMovieCard(movie) {
    const card = document.createElement('div');
    card.className = 'movie-card';
    card.tabIndex = 0; // 키보드 접근성
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `${movie.title} 영화 카드`);
    
    const favorites = getFavorites();
    const isFavorite = favorites.includes(movie.id);
    
    card.innerHTML = `
        <button 
            class="favorite-btn ${isFavorite ? 'active' : ''}" 
            data-movie-id="${movie.id}"
            aria-label="${isFavorite ? '즐겨찾기에서 제거' : '즐겨찾기에 추가'}"
            onclick="event.stopPropagation(); toggleFavorite(${movie.id})"
        >
            ${isFavorite ? '★' : '☆'}
        </button>
        <img 
            src="${getPosterUrl(movie.poster_path)}" 
            alt="${movie.title} 포스터"
            class="movie-poster"
            loading="lazy"
        >
        <div class="movie-info">
            <h3 class="movie-title">${movie.title}</h3>
            <div class="movie-rating">
                <span class="rating-star">⭐</span>
                <span>${movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A'}</span>
            </div>
            <p class="movie-overview">${movie.overview || '줄거리 정보가 없습니다.'}</p>
        </div>
    `;
    
    // 카드에 movie-id 속성 추가 (즐겨찾기 뷰에서 제거 시 사용)
    card.setAttribute('data-movie-id', movie.id);
    
    // 카드 클릭 이벤트
    card.addEventListener('click', () => {
        fetchMovieDetails(movie.id);
    });
    
    // 키보드 접근성 (Enter 키)
    card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fetchMovieDetails(movie.id);
        }
    });
    
    return card;
}

/**
 * 영화 상세 모달 표시
 * @param {Object} movie - 영화 상세 객체
 */
function displayMovieModal(movie) {
    // 감독 찾기
    const director = movie.credits?.crew?.find(person => person.job === 'Director');
    
    // 상위 4명의 배우
    const topCast = movie.credits?.cast?.slice(0, 4) || [];
    
    // 장르 목록
    const genreNames = movie.genres?.map(g => g.name) || [];
    
    modalBody.innerHTML = `
        <div class="modal-header">
            <img 
                src="${getPosterUrl(movie.poster_path)}" 
                alt="${movie.title} 포스터"
                class="modal-poster"
            >
            <div class="modal-header-info">
                <h2 id="modalTitle" class="modal-title">${movie.title}</h2>
                <div class="modal-meta">
                    <span>개봉일: ${formatDate(movie.release_date)}</span>
                    ${movie.runtime ? `<span>러닝타임: ${formatRuntime(movie.runtime)}</span>` : ''}
                </div>
                <div class="modal-genres">
                    ${genreNames.map(genre => `<span class="genre-tag">${genre}</span>`).join('')}
                </div>
                <div class="modal-rating">
                    <span class="rating-star">⭐</span>
                    <span>${movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A'}</span>
                    <span>(${movie.vote_count ? movie.vote_count.toLocaleString() : 0}명 평가)</span>
                </div>
            </div>
        </div>
        
        <div class="modal-section">
            <h3 class="modal-section-title">줄거리</h3>
            <p class="modal-overview-text">${movie.overview || '줄거리 정보가 없습니다.'}</p>
        </div>
        
        ${director ? `
        <div class="modal-section">
            <h3 class="modal-section-title">감독</h3>
            <div class="modal-director">
                <p><strong>${director.name}</strong></p>
            </div>
        </div>
        ` : ''}
        
        ${topCast.length > 0 ? `
        <div class="modal-section">
            <h3 class="modal-section-title">주요 배우</h3>
            <div class="modal-cast">
                <div class="cast-list">
                    ${topCast.map(actor => `
                        <div class="cast-item">
                            <img 
                                src="${getProfileUrl(actor.profile_path)}" 
                                alt="${actor.name} 프로필"
                                class="cast-photo"
                                loading="lazy"
                            >
                            <p class="cast-name">${actor.name}</p>
                            <p class="cast-character">${actor.character || ''}</p>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
        ` : ''}
    `;
    
    openModal();
}

/**
 * 모달 열기
 */
function openModal() {
    movieModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden'; // 배경 스크롤 방지
    
    // 포커스 트랩 설정
    trapFocus(movieModal);
    
    // 모달 닫기 버튼에 포커스
    closeModal.focus();
}

/**
 * 모달 닫기
 */
function closeModalFunc() {
    movieModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = ''; // 배경 스크롤 복원
    
    // 포커스 트랩 해제
    releaseFocusTrap();
}

/**
 * 포커스 트랩 (접근성)
 * 모달 내부에서만 포커스가 순환하도록 함
 */
let focusableElements = [];
let firstFocusableElement = null;
let lastFocusableElement = null;

function trapFocus(modalElement) {
    // 모달 내부의 포커스 가능한 요소들 찾기
    focusableElements = modalElement.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    
    firstFocusableElement = focusableElements[0];
    lastFocusableElement = focusableElements[focusableElements.length - 1];
    
    // 키보드 이벤트 리스너 추가
    modalElement.addEventListener('keydown', handleModalKeyDown);
}

function releaseFocusTrap() {
    const modalElement = movieModal;
    modalElement.removeEventListener('keydown', handleModalKeyDown);
    focusableElements = [];
}

function handleModalKeyDown(e) {
    // Tab 키 처리
    if (e.key === 'Tab') {
        if (e.shiftKey) {
            // Shift + Tab: 역방향
            if (document.activeElement === firstFocusableElement) {
                e.preventDefault();
                lastFocusableElement.focus();
            }
        } else {
            // Tab: 순방향
            if (document.activeElement === lastFocusableElement) {
                e.preventDefault();
                firstFocusableElement.focus();
            }
        }
    }
    
    // ESC 키로 모달 닫기
    if (e.key === 'Escape') {
        closeModalFunc();
    }
}

/**
 * 페이지네이션 업데이트
 * 즐겨찾기 뷰에서는 절대 표시하지 않음
 */
function updatePagination() {
    // 즐겨찾기 뷰일 경우 페이지네이션 항상 숨김 (중요: 절대 표시하지 않음)
    if (isFavoritesView) {
        pagination.style.display = 'none';
        return;
    }
    
    if (totalPages <= 1) {
        pagination.style.display = 'none';
        return;
    }
    
    pagination.style.display = 'flex';
    pageInfo.textContent = `페이지 ${currentPage} / ${totalPages}`;
    
    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage === totalPages;
}

/**
 * 로딩 인디케이터 표시/숨김
 */
function showLoading(show) {
    loading.style.display = show ? 'block' : 'none';
}

/**
 * 결과 없음 메시지 표시/숨김
 */
function showNoResults() {
    noResults.style.display = 'block';
    moviesGrid.innerHTML = '';
}

function hideNoResults() {
    noResults.style.display = 'none';
}

/**
 * 오류 메시지 표시
 */
function showError(message) {
    alert(message); // 간단한 구현
}

// ============================================
// 이벤트 리스너
// ============================================

// 검색 버튼 클릭
searchBtn.addEventListener('click', () => {
    const query = searchInput.value.trim();
    if (query) {
        // 즐겨찾기 뷰 해제
        if (isFavoritesView) {
            isFavoritesView = false;
            favoritesToggle.classList.remove('active');
            hideEmptyFavorites();
        }
        
        currentQuery = query;
        currentPage = 1;
        currentGenreId = '';
        genreFilter.value = '';
        
        // 홈 화면 상태 저장 (즐겨찾기 뷰로 전환 시 복원용)
        savedHomeState.page = 1;
        savedHomeState.query = query;
        savedHomeState.genreId = '';
        
        searchMovies(query, 1);
        clearBtn.style.display = 'inline-block';
    }
});

// 검색 입력창 Enter 키
searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        searchBtn.click();
    }
});

// 검색 초기화 버튼
clearBtn.addEventListener('click', () => {
    // 즐겨찾기 뷰 해제
    if (isFavoritesView) {
        isFavoritesView = false;
        favoritesToggle.classList.remove('active');
        hideEmptyFavorites();
    }
    
    searchInput.value = '';
    currentQuery = '';
    currentPage = 1;
    currentGenreId = '';
    genreFilter.value = '';
    clearBtn.style.display = 'none';
    
    // 홈 화면 상태 저장 (즐겨찾기 뷰로 전환 시 복원용)
    savedHomeState.page = 1;
    savedHomeState.query = '';
    savedHomeState.genreId = '';
    
    fetchPopularMovies(1, '');
});

// 즐겨찾기 토글 버튼
favoritesToggle.addEventListener('click', () => {
    isFavoritesView = !isFavoritesView;
    
    if (isFavoritesView) {
        // 즐겨찾기 뷰로 전환: 현재 홈 화면 상태 저장
        savedHomeState.page = currentPage;
        savedHomeState.query = currentQuery;
        savedHomeState.genreId = currentGenreId;
        
        favoritesToggle.classList.add('active');
        favoritesToggle.setAttribute('aria-label', '전체 목록 보기');
        displayFavorites();
    } else {
        // 홈 화면으로 복귀: 저장된 상태 복원
        favoritesToggle.classList.remove('active');
        favoritesToggle.setAttribute('aria-label', '즐겨찾기 보기');
        hideEmptyFavorites();
        
        // 저장된 상태로 복원
        currentPage = savedHomeState.page;
        currentQuery = savedHomeState.query;
        currentGenreId = savedHomeState.genreId;
        
        // 검색어와 장르 필터 UI 복원
        if (currentQuery) {
            searchInput.value = currentQuery;
            clearBtn.style.display = 'inline-block';
        } else {
            searchInput.value = '';
            clearBtn.style.display = 'none';
        }
        genreFilter.value = currentGenreId;
        
        // 이전 뷰로 복귀
        if (currentQuery) {
            searchMovies(currentQuery, currentPage);
        } else {
            fetchPopularMovies(currentPage, currentGenreId);
        }
    }
});

// 장르 필터 변경
genreFilter.addEventListener('change', (e) => {
    // 즐겨찾기 뷰일 경우 필터 무시
    if (isFavoritesView) {
        genreFilter.value = '';
        return;
    }
    
    currentGenreId = e.target.value;
    currentPage = 1;
    
    if (currentQuery) {
        // 검색 중이면 검색 결과에 장르 필터 적용 (간단히 인기 영화로 전환)
        currentQuery = '';
        searchInput.value = '';
        clearBtn.style.display = 'none';
    }
    
    // 홈 화면 상태 저장 (즐겨찾기 뷰로 전환 시 복원용)
    savedHomeState.page = 1;
    savedHomeState.query = '';
    savedHomeState.genreId = currentGenreId;
    
    fetchPopularMovies(1, currentGenreId);
});

// 페이지네이션 버튼
// 즐겨찾기 뷰에서는 페이지네이션이 숨겨져 있으므로 이 이벤트는 실행되지 않음
prevBtn.addEventListener('click', () => {
    // 즐겨찾기 뷰에서는 페이지 이동 불가
    if (isFavoritesView) {
        return;
    }
    
    if (currentPage > 1) {
        currentPage--;
        // 홈 화면 상태 저장 (즐겨찾기 뷰로 전환 시 복원용)
        savedHomeState.page = currentPage;
        savedHomeState.query = currentQuery;
        savedHomeState.genreId = currentGenreId;
        
        if (currentQuery) {
            searchMovies(currentQuery, currentPage);
        } else {
            fetchPopularMovies(currentPage, currentGenreId);
        }
        // 페이지 상단으로 스크롤
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

nextBtn.addEventListener('click', () => {
    // 즐겨찾기 뷰에서는 페이지 이동 불가
    if (isFavoritesView) {
        return;
    }
    
    if (currentPage < totalPages) {
        currentPage++;
        // 홈 화면 상태 저장 (즐겨찾기 뷰로 전환 시 복원용)
        savedHomeState.page = currentPage;
        savedHomeState.query = currentQuery;
        savedHomeState.genreId = currentGenreId;
        
        if (currentQuery) {
            searchMovies(currentQuery, currentPage);
        } else {
            fetchPopularMovies(currentPage, currentGenreId);
        }
        // 페이지 상단으로 스크롤
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

// 모달 닫기 버튼
closeModal.addEventListener('click', closeModalFunc);

// 모달 오버레이 클릭 시 닫기
movieModal.querySelector('.modal-overlay').addEventListener('click', closeModalFunc);

// ============================================
// 초기화
// ============================================

/**
 * 앱 초기화
 */
async function init() {
    // 이미지 구성 정보 가져오기
    await fetchImageConfig();
    
    // 장르 목록 가져오기
    await fetchGenres();
    
    // 인기 영화 로드
    await fetchPopularMovies(1, '');
}

// DOM이 로드되면 초기화 실행
document.addEventListener('DOMContentLoaded', init);

