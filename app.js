// AquaSort - Water Sort Puzzle Game Logic

// Stack Data Structure for liquid layers
class Stack {
  constructor(maxSize = 4) {
    this.items = [];
    this.maxSize = maxSize;
  }

  push(item) {
    if (this.isFull()) return false;
    this.items.push(item);
    return true;
  }

  pop() {
    return this.items.pop();
  }

  peek() {
    return this.items[this.items.length - 1];
  }

  isEmpty() {
    return this.items.length === 0;
  }

  isFull() {
    return this.items.length === this.maxSize;
  }

  size() {
    return this.items.length;
  }

  clear() {
    this.items = [];
  }

  // Returns the consecutive count of the top color layer
  getTopQty() {
    if (this.isEmpty()) return 0;
    const topColor = this.peek();
    let count = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.items[i] === topColor) {
        count++;
      } else {
        break;
      }
    }
    return count;
  }
}

// Game State variables
let bottles = [];
let selectedBottleIndex = null;
let movesCount = 0;
let soundEnabled = true;
let isAnimating = false;

// Audio System (Synthesized sounds via Web Audio API)
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playSound(type) {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    if (type === 'select') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.exponentialRampToValueAtTime(700, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'pour') {
      // Pouring sound: bubby sine frequency shift
      const duration = 0.4;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(250, now);
      osc.frequency.linearRampToValueAtTime(380, now + duration);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } else if (type === 'error') {
      // Low buzz sound
      const duration = 0.25;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(120, now);
      osc2.frequency.setValueAtTime(122, now); // Detune
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.linearRampToValueAtTime(0.001, now + duration);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration);
      osc2.stop(now + duration);
    } else if (type === 'win') {
      // Celebratory arpeggio
      const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, idx) => {
        const noteTime = now + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, noteTime);
        gain.gain.setValueAtTime(0.08, noteTime);
        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(noteTime);
        osc.stop(noteTime + 0.25);
      });
    }
  } catch (e) {
    console.warn("Audio Context blocked or failed to load:", e);
  }
}

// Generate the puzzle board
function generatePuzzle() {
  const colors = ['red', 'blue', 'green'];
  let pool = [];
  
  // Fill the pool with 4 elements of each of the 3 colors (12 elements total)
  colors.forEach(color => {
    for (let i = 0; i < 4; i++) {
      pool.push(color);
    }
  });

  let solved = true;
  let resultBottles = [];

  // Shuffle until we have a setup where no bottle is already solved
  while (solved) {
    // Fisher-Yates Shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    resultBottles = [new Stack(), new Stack(), new Stack(), new Stack(), new Stack()];
    
    // Distribute into first 3 bottles
    for (let i = 0; i < pool.length; i++) {
      const targetBottleIdx = Math.floor(i / 4);
      resultBottles[targetBottleIdx].push(pool[i]);
    }

    // Validation: ensure none of the filled bottles is pre-solved (all 4 layers same color)
    let preSolvedFound = false;
    for (let i = 0; i < 3; i++) {
      const items = resultBottles[i].items;
      if (items.length === 4 && items.every(c => c === items[0])) {
        preSolvedFound = true;
        break;
      }
    }

    if (!preSolvedFound) {
      solved = false;
    }
  }

  return resultBottles;
}

// Check if a pour move is valid
function canPour(srcIdx, tgtIdx) {
  const src = bottles[srcIdx];
  const tgt = bottles[tgtIdx];

  if (srcIdx === tgtIdx) return false;
  if (src.isEmpty()) return false;
  if (tgt.isFull()) return false;

  // Target must be empty OR top color must match source's top color
  if (!tgt.isEmpty() && tgt.peek() !== src.peek()) return false;

  return true;
}

// Execute shake animation for errors
function shakeBottle(idx) {
  const el = document.getElementById(`bottle-${idx}`);
  if (el) {
    el.classList.add('shake');
    setTimeout(() => {
      el.classList.remove('shake');
    }, 400);
  }
}

// Check if player has solved the puzzle
function checkWin() {
  // Every bottle must be either completely empty OR full with identical colors
  return bottles.every(b => {
    if (b.isEmpty()) return true;
    if (b.size() !== 4) return false;
    const firstColor = b.items[0];
    return b.items.every(color => color === firstColor);
  });
}

// Handle Winning state
function handleWin() {
  playSound('win');
  
  // Confetti burst
  confetti({
    particleCount: 150,
    spread: 80,
    origin: { y: 0.65 }
  });
  
  // Show Modal after brief delay
  setTimeout(() => {
    document.getElementById('win-moves').textContent = movesCount;
    openModal('win-modal');
  }, 500);
}

// Pour animation and logic execution
function executePour(srcIdx, tgtIdx) {
  isAnimating = true;
  const src = bottles[srcIdx];
  const tgt = bottles[tgtIdx];

  const color = src.peek();
  const pourQty = Math.min(src.getTopQty(), 4 - tgt.size());

  const srcEl = document.getElementById(`bottle-${srcIdx}`);
  const tgtEl = document.getElementById(`bottle-${tgtIdx}`);
  
  // Compute positions
  const srcRect = srcEl.getBoundingClientRect();
  const tgtRect = tgtEl.getBoundingClientRect();
  const dx = tgtRect.left - srcRect.left;
  const dy = tgtRect.top - srcRect.top;

  // Apply positions to source CSS variables
  srcEl.style.setProperty('--dx', `${dx}px`);
  srcEl.style.setProperty('--dy', `${dy}px`);

  // Remove selection visual to allow smooth tilt
  srcEl.classList.remove('selected');

  // Trigger tilt animation
  const isTargetLeft = dx < 0;
  srcEl.classList.add(isTargetLeft ? 'pour-left' : 'pour-right');

  // Increment and render move count
  movesCount++;
  document.getElementById('moves-count').textContent = movesCount;

  // Set up pour stream
  const streamEl = document.getElementById(`stream-${tgtIdx}`);
  streamEl.className = `pour-stream active stream-${color}`;
  const tgtCurrentSize = tgt.size();
  streamEl.style.height = `calc(100% + 40px - ${tgtCurrentSize * 23.5}%)`;

  // Start the physical liquid level transfer
  setTimeout(() => {
    playSound('pour');

    // Shrink source layer elements
    const srcSize = src.size();
    for (let i = 0; i < pourQty; i++) {
      const layerIdx = srcSize - 1 - i;
      const layerEl = document.getElementById(`layer-${srcIdx}-${layerIdx}`);
      if (layerEl) {
        layerEl.style.height = '0';
      }
    }

    // Place a wave on the new source top layer if it has liquid remaining
    const newSrcTopIdx = srcSize - 1 - pourQty;
    if (newSrcTopIdx >= 0) {
      const newSrcTopEl = document.getElementById(`layer-${srcIdx}-${newSrcTopIdx}`);
      if (newSrcTopEl && !newSrcTopEl.querySelector('.liquid-wave')) {
        newSrcTopEl.innerHTML = '<div class="liquid-wave"></div>';
      }
    }

    // Shrink wave from target's previous top layer
    if (tgtCurrentSize > 0) {
      const prevTopEl = document.getElementById(`layer-${tgtIdx}-${tgtCurrentSize - 1}`);
      if (prevTopEl) {
        const wave = prevTopEl.querySelector('.liquid-wave');
        if (wave) wave.remove();
      }
    }

    // Inject temporary elements inside target's DOM to animate height expansion
    const tgtContainer = tgtEl.querySelector('.liquid-container');
    const newLayers = [];

    for (let i = 0; i < pourQty; i++) {
      const layerIdx = tgtCurrentSize + i;
      const isTop = (i === pourQty - 1);
      const waveHtml = isTop ? '<div class="liquid-wave"></div>' : '';

      const newLayerEl = document.createElement('div');
      newLayerEl.className = `liquid-layer color-${color}`;
      newLayerEl.id = `layer-${tgtIdx}-${layerIdx}`;
      newLayerEl.style.height = '0';
      newLayerEl.innerHTML = waveHtml;

      tgtContainer.appendChild(newLayerEl);
      newLayers.push(newLayerEl);
    }

    // Force DOM reflow to enable transition
    void tgtContainer.offsetWidth;

    // Transition height of new layers to their standard sizes
    newLayers.forEach(el => {
      el.style.height = '23.5%';
    });

  }, 350);

  // Turn off the stream overlay
  setTimeout(() => {
    streamEl.classList.remove('active');
  }, 900);

  // Finish animation: commit elements to model stacks and redraw the board
  setTimeout(() => {
    srcEl.classList.remove('pour-left', 'pour-right');

    // Transfer the items inside the Stack models
    for (let i = 0; i < pourQty; i++) {
      tgt.push(src.pop());
    }

    selectedBottleIndex = null;
    isAnimating = false;
    renderBoard();

    // Verify win condition
    if (checkWin()) {
      handleWin();
    }
  }, 1200);
}

// Bottle Selection Event Router
window.handleBottleClick = function(index) {
  if (isAnimating) return;

  // Attempt to initialize audio context on user interaction
  getAudioContext();

  if (selectedBottleIndex === null) {
    // Select Source Bottle
    if (bottles[index].isEmpty()) {
      playSound('error');
      shakeBottle(index);
      return;
    }
    selectedBottleIndex = index;
    playSound('select');
    renderBoard();
  } else {
    // Resolve Target Bottle
    const srcIndex = selectedBottleIndex;
    const tgtIndex = index;

    if (srcIndex === tgtIndex) {
      // Clicked selected again: Deselect
      selectedBottleIndex = null;
      playSound('select');
      renderBoard();
      return;
    }

    if (canPour(srcIndex, tgtIndex)) {
      executePour(srcIndex, tgtIndex);
    } else {
      // Re-selection shortcut if target bottle has items
      if (!bottles[tgtIndex].isEmpty()) {
        selectedBottleIndex = tgtIndex;
        playSound('select');
        renderBoard();
      } else {
        // Failed pour, trigger visual error feedback
        playSound('error');
        shakeBottle(srcIndex);
        selectedBottleIndex = null;
        renderBoard();
      }
    }
  }
};

// Render Game Board UI
function renderBoard() {
  const container = document.getElementById('game-board');
  container.innerHTML = '';

  bottles.forEach((b, idx) => {
    const isSelected = (selectedBottleIndex === idx);
    
    // Generate inner layers elements
    const layersHtml = b.items.map((color, layerIdx) => {
      const isTop = (layerIdx === b.items.length - 1);
      const waveHtml = isTop ? '<div class="liquid-wave"></div>' : '';
      return `
        <div class="liquid-layer color-${color}" style="height: 23.5%" id="layer-${idx}-${layerIdx}">
          ${waveHtml}
        </div>
      `;
    }).join('');

    const bottleWrapper = document.createElement('div');
    bottleWrapper.className = 'bottle-wrapper';
    bottleWrapper.id = `bottle-wrapper-${idx}`;

    bottleWrapper.innerHTML = `
      <div class="bottle ${isSelected ? 'selected' : ''}" id="bottle-${idx}" onclick="handleBottleClick(${idx})">
        <div class="liquid-container">
          ${layersHtml}
        </div>
        <div class="pour-stream" id="stream-${idx}"></div>
      </div>
    `;

    container.appendChild(bottleWrapper);
  });
}

// Reset Game System
function resetGame() {
  bottles = generatePuzzle();
  selectedBottleIndex = null;
  movesCount = 0;
  isAnimating = false;
  document.getElementById('moves-count').textContent = movesCount;
  renderBoard();
  playSound('select');
}

// Modal Toggle Utilities
function openModal(id) {
  const modal = document.getElementById(id);
  const card = modal.querySelector('.glass-panel');
  modal.classList.remove('hidden');
  void modal.offsetWidth; // Reflow
  modal.classList.remove('opacity-0');
  card.classList.remove('scale-95');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  const card = modal.querySelector('.glass-panel');
  modal.classList.add('opacity-0');
  card.classList.add('scale-95');
  
  setTimeout(() => {
    modal.classList.add('hidden');
  }, 300);
}

// Document Bindings
document.addEventListener('DOMContentLoaded', () => {
  // Initial board load
  resetGame();

  // Reset Game Event
  document.getElementById('btn-reset').addEventListener('click', resetGame);

  // Sound Toggle Button
  const btnSound = document.getElementById('btn-sound');
  const soundIcon = document.getElementById('sound-icon');
  btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    if (soundEnabled) {
      soundIcon.className = 'fa-solid fa-volume-high';
      playSound('select');
    } else {
      soundIcon.className = 'fa-solid fa-volume-xmark';
    }
  });

  // Info Modals
  document.getElementById('btn-info').addEventListener('click', () => {
    playSound('select');
    openModal('info-modal');
  });
  
  document.getElementById('btn-info-close').addEventListener('click', () => {
    playSound('select');
    closeModal('info-modal');
  });

  // Replay Button on Victory Modal
  document.getElementById('btn-win-replay').addEventListener('click', () => {
    closeModal('win-modal');
    resetGame();
  });
});
