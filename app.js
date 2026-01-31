/**
 * GLBT/GLB 3D Viewer Application
 * Fixed ungroup + Snap/Magnet feature
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// ========================================
// Global State
// ========================================

let scene, camera, renderer, controls, transformControls;
let perspectiveCamera, orthoCamera;
let loadedModels = [];
let userGroups = [];
let allMeshes = []; // All meshes for raycasting
let selectedObjects = [];
let mixer = null;
let animations = [];
let currentAction = null;
let clock = new THREE.Clock();
let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();
let gridHelper = null;

// Snap settings
let snapEnabled = true;
let snapDistance = 1.0;

// Keyboard movement settings
let moveStep = 0.05;

// Lights
let ambientLight, mainLight, fillLight, backLight, hemiLight;

// Settings storage
const DEFAULT_SETTINGS = {
    backgroundColor: 0x1a1a2e,
    ambientLight: 0.8,
    mainLight: 1.5,
    fillLight: 0.6,
    backLight: 0.8,
    gridVisible: true,
    gridColor: 0x4a4a6a,
    gridOpacity: 0.5,
    snapEnabled: true,
    snapDistance: 1.0,
    moveStep: 0.05,
    environment: 'none',
    wireframeEnabled: false
};

let settings = { ...DEFAULT_SETTINGS };
let wireframeEnabled = false;

// DOM Elements
const canvas = document.getElementById('canvas');
const viewport = document.getElementById('viewport');
const loadingScreen = document.getElementById('loading-screen');
const dropZone = document.getElementById('drop-zone');
const emptyState = document.getElementById('empty-state');
const fileInput = document.getElementById('file-input');
const uploadBtn = document.getElementById('upload-btn');
const addFileInput = document.getElementById('add-file-input');
const addModelBtn = document.getElementById('add-model-btn');

const modelCountEl = document.getElementById('model-count');
const meshCountEl = document.getElementById('mesh-count');
const animationCountEl = document.getElementById('animation-count');
const selectedObjectNameEl = document.getElementById('selected-object-name');
const fpsCounter = document.getElementById('fps-counter');

const playBtn = document.getElementById('play-btn');
const pauseBtn = document.getElementById('pause-btn');
const stopBtn = document.getElementById('stop-btn');
const animationSelect = document.getElementById('animation-select');
const speedSlider = document.getElementById('speed-slider');
const speedValue = document.getElementById('speed-value');
const animationProgress = document.getElementById('animation-progress');
const animationTime = document.getElementById('animation-time');
const animationScrubber = document.getElementById('animation-scrubber');

const modeTranslate = document.getElementById('mode-translate');
const modeRotate = document.getElementById('mode-rotate');
const modeScale = document.getElementById('mode-scale');
const groupSelectedBtn = document.getElementById('group-selected-btn');
const ungroupSelectedBtn = document.getElementById('ungroup-selected-btn');
const resetSelectedBtn = document.getElementById('reset-selected-btn');
const clearSelectionBtn = document.getElementById('clear-selection-btn');

const resetCameraBtn = document.getElementById('reset-camera-btn');
const resetTransformsBtn = document.getElementById('reset-transforms-btn');
const fullscreenBtn = document.getElementById('fullscreen-btn');
const clearSceneBtn = document.getElementById('clear-scene-btn');

const ambientSlider = document.getElementById('ambient-slider');
const ambientValue = document.getElementById('ambient-value');
const mainLightSlider = document.getElementById('main-light-slider');
const mainLightValue = document.getElementById('main-light-value');
const fillLightSlider = document.getElementById('fill-light-slider');
const fillLightValue = document.getElementById('fill-light-value');
const backLightSlider = document.getElementById('back-light-slider');
const backLightValue = document.getElementById('back-light-value');
const environmentSelect = document.getElementById('environment-select');

const bgColorPicker = document.getElementById('bg-color-picker');
const bgColorHex = document.getElementById('bg-color-hex');
const gridToggle = document.getElementById('grid-toggle');
const gridColorPicker = document.getElementById('grid-color-picker');
const gridColorHex = document.getElementById('grid-color-hex');
const gridOpacitySlider = document.getElementById('grid-opacity-slider');
const gridOpacityValue = document.getElementById('grid-opacity-value');

const snapToggle = document.getElementById('snap-toggle');
const snapDistanceSlider = document.getElementById('snap-distance-slider');

const modelsList = document.getElementById('models-list');

// ========================================
// Init
// ========================================

function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);

    const aspect = viewport.clientWidth / viewport.clientHeight;
    perspectiveCamera = new THREE.PerspectiveCamera(50, aspect, 0.1, 1000);
    perspectiveCamera.position.set(5, 3, 5);

    const frustumSize = 10;
    orthoCamera = new THREE.OrthographicCamera(
        -frustumSize * aspect / 2,
        frustumSize * aspect / 2,
        frustumSize / 2,
        -frustumSize / 2,
        0.1,
        1000
    );
    orthoCamera.position.copy(perspectiveCamera.position);
    orthoCamera.userData.frustumSize = frustumSize;

    camera = perspectiveCamera;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(viewport.clientWidth, viewport.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Use NoToneMapping to preserve original colors (especially white)
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;

    setupLights();

    gridHelper = new THREE.GridHelper(20, 20, 0x4a4a6a, 0x3a3a5a);
    gridHelper.material.opacity = 0.5;
    gridHelper.material.transparent = true;
    scene.add(gridHelper);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.screenSpacePanning = true;
    controls.minDistance = 0.5;
    controls.maxDistance = 100;

    transformControls = new TransformControls(camera, renderer.domElement);
    transformControls.setMode('translate');
    transformControls.addEventListener('dragging-changed', (e) => {
        controls.enabled = !e.value;
        // Apply snap when drag ends
        if (!e.value && snapEnabled) {
            applySnapToSelected(getSnapAxisFromTransformControls());
        }
    });
    scene.add(transformControls);

    // Load settings from localStorage
    loadSettings();
    
    // Apply saved settings to scene
    applySettings();

    setupEventListeners();
    updateLighting();
    animate();

    console.log('GLBT Viewer initialized with Snap feature');

    // Listen for file-dropped custom event from inline script
    window.addEventListener('file-dropped', (e) => {
        console.log('file-dropped event received:', e.detail);
        const { file, path } = e.detail;
        if (path) {
            console.log('Loading from path:', path);
            loadFileFromPath(path);
        } else if (file) {
            console.log('Loading from File object:', file.name);
            loadFile(file);
        }
    });

    // Electron IPC handlers
    if (window.electronAPI) {
        console.log('Running in Electron mode');

        window.electronAPI.onOpenFile((filePath) => {
            clearScene();
            loadFileFromPath(filePath);
        });

        window.electronAPI.onAddFile((filePath) => {
            loadFileFromPath(filePath);
        });

        window.electronAPI.onClearScene(() => {
            clearScene();
        });

        window.electronAPI.onSelectAll(() => {
            clearSelection();
            allMeshes.forEach(m => addToSelection(m));
        });

        window.electronAPI.onClearSelection(() => {
            clearSelection();
        });

        window.electronAPI.onGroupSelected(() => {
            groupSelected();
        });

        window.electronAPI.onUngroupSelected(() => {
            ungroupSelected();
        });

        window.electronAPI.onResetCamera(() => {
            resetCamera();
        });
    }
}

function setupLights() {
    ambientLight = new THREE.AmbientLight(0xffffff, settings.ambientLight);
    scene.add(ambientLight);

    mainLight = new THREE.DirectionalLight(0xffffff, settings.mainLight);
    mainLight.position.set(5, 10, 7);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    scene.add(mainLight);

    fillLight = new THREE.DirectionalLight(0x8888ff, settings.fillLight);
    fillLight.position.set(-5, 5, -5);
    scene.add(fillLight);

    backLight = new THREE.DirectionalLight(0xffffff, settings.backLight);
    backLight.position.set(0, 5, -10);
    scene.add(backLight);

    hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    scene.add(hemiLight);
}

// ========================================
// Events
// ========================================

function setupEventListeners() {
    window.addEventListener('resize', onWindowResize);

    if (uploadBtn) uploadBtn.addEventListener('click', () => fileInput.click());
    if (fileInput) fileInput.addEventListener('change', handleFileInputChange);
    if (addModelBtn) addModelBtn.addEventListener('click', () => addFileInput.click());
    if (addFileInput) addFileInput.addEventListener('change', handleAddFileChange);

    // Drag and drop is now handled by inline script in HTML
    // No additional handlers needed here

    canvas.addEventListener('click', onCanvasClick);

    if (playBtn) playBtn.addEventListener('click', playAnimation);
    if (pauseBtn) pauseBtn.addEventListener('click', pauseAnimation);
    if (stopBtn) stopBtn.addEventListener('click', stopAnimation);
    if (animationSelect) animationSelect.addEventListener('change', onAnimationChange);
    if (speedSlider) speedSlider.addEventListener('input', onSpeedChange);
    if (animationScrubber) animationScrubber.addEventListener('input', onAnimationScrub);
    if (animationScrubber) animationScrubber.addEventListener('input', onAnimationScrub);

    if (modeTranslate) modeTranslate.addEventListener('click', () => setTransformMode('translate'));
    if (modeRotate) modeRotate.addEventListener('click', () => setTransformMode('rotate'));
    if (modeScale) modeScale.addEventListener('click', () => setTransformMode('scale'));

    if (groupSelectedBtn) groupSelectedBtn.addEventListener('click', groupSelected);
    if (ungroupSelectedBtn) ungroupSelectedBtn.addEventListener('click', ungroupSelected);
    if (resetSelectedBtn) resetSelectedBtn.addEventListener('click', resetSelected);
    if (clearSelectionBtn) clearSelectionBtn.addEventListener('click', clearSelection);

    if (resetTransformsBtn) resetTransformsBtn.addEventListener('click', resetAllTransforms);
    if (clearSceneBtn) clearSceneBtn.addEventListener('click', clearScene);

    // Settings reset buttons
    const resetLightingBtn = document.getElementById('reset-lighting-btn');
    const resetBackgroundBtn = document.getElementById('reset-background-btn');
    const resetGridBtn = document.getElementById('reset-grid-btn');
    if (resetLightingBtn) resetLightingBtn.addEventListener('click', resetLightingSettings);
    if (resetBackgroundBtn) resetBackgroundBtn.addEventListener('click', resetBackgroundSettings);
    if (resetGridBtn) resetGridBtn.addEventListener('click', resetGridSettings);

    if (ambientSlider) ambientSlider.addEventListener('input', updateLighting);
    if (mainLightSlider) mainLightSlider.addEventListener('input', updateLighting);
    if (fillLightSlider) fillLightSlider.addEventListener('input', updateLighting);
    if (backLightSlider) backLightSlider.addEventListener('input', updateLighting);
    if (environmentSelect) environmentSelect.addEventListener('change', applyEnvironment);

    if (bgColorPicker) bgColorPicker.addEventListener('input', updateBackgroundColor);
    if (gridToggle) gridToggle.addEventListener('change', () => {
        gridHelper.visible = gridToggle.checked;
        settings.gridVisible = gridToggle.checked;
        saveSettings();
    });
    if (gridColorPicker) gridColorPicker.addEventListener('input', updateGridColor);
    if (gridOpacitySlider) gridOpacitySlider.addEventListener('input', updateGridOpacity);

    // Snap controls
    if (snapToggle) snapToggle.addEventListener('change', () => {
        snapEnabled = snapToggle.checked;
        settings.snapEnabled = snapEnabled;
        saveSettings();
        console.log('Snap enabled:', snapEnabled);
    });
    
    // Wireframe toggle
    const wireframeToggle = document.getElementById('wireframe-toggle');
    if (wireframeToggle) wireframeToggle.addEventListener('change', toggleWireframe);
    
    if (snapDistanceSlider) snapDistanceSlider.addEventListener('input', () => {
        snapDistance = parseFloat(snapDistanceSlider.value);
        settings.snapDistance = snapDistance;
        saveSettings();
        const snapDistanceValueEl = document.getElementById('snap-distance-value');
        if (snapDistanceValueEl) snapDistanceValueEl.textContent = snapDistance.toFixed(1);
    });

    // Move step slider
    const moveStepSlider = document.getElementById('move-step-slider');
    if (moveStepSlider) moveStepSlider.addEventListener('input', () => {
        moveStep = parseFloat(moveStepSlider.value);
        settings.moveStep = moveStep;
        saveSettings();
        const moveStepValueEl = document.getElementById('move-step-value');
        if (moveStepValueEl) moveStepValueEl.textContent = moveStep.toFixed(3);
    });

    // Rotation axis buttons
    const rotAxisX = document.getElementById('rot-axis-x');
    const rotAxisY = document.getElementById('rot-axis-y');
    const rotAxisZ = document.getElementById('rot-axis-z');

    if (rotAxisX) rotAxisX.addEventListener('click', () => setRotationAxis('x'));
    if (rotAxisY) rotAxisY.addEventListener('click', () => setRotationAxis('y'));
    if (rotAxisZ) rotAxisZ.addEventListener('click', () => setRotationAxis('z'));

    // Rotation angle buttons
    document.querySelectorAll('.angle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const angle = parseFloat(btn.dataset.angle);
            rotateSelected(angle);
        });
    });

    // Custom angle input
    const customAngleInput = document.getElementById('custom-angle-input');
    const applyCustomAngle = document.getElementById('apply-custom-angle');

    if (applyCustomAngle) {
        applyCustomAngle.addEventListener('click', () => {
            const angle = parseFloat(customAngleInput.value);
            if (!isNaN(angle)) {
                rotateSelected(angle);
                customAngleInput.value = '';
            }
        });
    }

    if (customAngleInput) {
        customAngleInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const angle = parseFloat(customAngleInput.value);
                if (!isNaN(angle)) {
                    rotateSelected(angle);
                    customAngleInput.value = '';
                }
            }
        });
    }

    if (resetCameraBtn) resetCameraBtn.addEventListener('click', resetCamera);
    if (fullscreenBtn) fullscreenBtn.addEventListener('click', toggleFullscreen);

    // Camera view buttons
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            setCameraView(view);
            // Update active state
            document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // Export
    const exportBtn = document.getElementById('export-btn');
    const exportFormatSelect = document.getElementById('export-format');
    const exportWidthInput = document.getElementById('export-width');
    const exportHeightInput = document.getElementById('export-height');

    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            const format = exportFormatSelect?.value || 'png';
            const width = parseInt(exportWidthInput?.value) || 1920;
            const height = parseInt(exportHeightInput?.value) || 1080;
            exportAsImage(width, height, format);
        });
    }

    // Export presets
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const width = parseInt(btn.dataset.width);
            const height = parseInt(btn.dataset.height);
            if (exportWidthInput) exportWidthInput.value = width;
            if (exportHeightInput) exportHeightInput.value = height;
        });
    });

    window.addEventListener('keydown', onKeyDown);
}

// Current rotation axis
let currentRotationAxis = 'x';

function setRotationAxis(axis) {
    currentRotationAxis = axis;
    document.querySelectorAll('.axis-btn').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.getElementById(`rot-axis-${axis}`);
    if (activeBtn) activeBtn.classList.add('active');
}

function rotateSelected(angleDegrees) {
    if (selectedObjects.length === 0) {
        console.log('No object selected for rotation');
        return;
    }

    const angleRadians = THREE.MathUtils.degToRad(angleDegrees);

    selectedObjects.forEach(obj => {
        switch (currentRotationAxis) {
            case 'x':
                obj.rotation.x += angleRadians;
                break;
            case 'y':
                obj.rotation.y += angleRadians;
                break;
            case 'z':
                obj.rotation.z += angleRadians;
                break;
        }
    });

    console.log(`🔄 Döndürüldü: ${angleDegrees}° (${currentRotationAxis.toUpperCase()} ekseni)`);
}

function handleFileInputChange(e) {
    if (e.target.files && e.target.files[0]) {
        clearScene();
        loadFile(e.target.files[0]);
    }
    fileInput.value = '';
}

function handleAddFileChange(e) {
    if (e.target.files && e.target.files[0]) {
        loadFile(e.target.files[0]);
    }
    addFileInput.value = '';
}

// Load file from path (for Electron)
async function loadFileFromPath(filePath) {
    if (!filePath) return;

    const fileName = filePath.split(/[/\\]/).pop();
    console.log('Loading from path:', filePath);

    showLoading();
    if (emptyState) emptyState.classList.add('hidden');

    try {
        // Use Electron API to read file via IPC
        if (window.electronAPI && window.electronAPI.readFile) {
            console.log('Reading file via Electron IPC...');
            const result = await window.electronAPI.readFile(filePath);
            
            if (result.success) {
                // Convert array back to ArrayBuffer
                const arrayBuffer = new Uint8Array(result.data).buffer;
                console.log('File read, size:', arrayBuffer.byteLength);
                loadModel(arrayBuffer, result.fileName || fileName);
            } else {
                throw new Error(result.error);
            }
        } else {
            // Fallback to URL loading (for browser)
            const fileUrl = filePath.startsWith('file://') ? filePath : `file://${filePath}`;
            const loader = createGLTFLoader();

            loader.load(
                fileUrl,
                (gltf) => {
                    loadGltfScene(gltf, fileName);
                },
                undefined,
                (error) => {
                    console.error('Error loading:', error);
                    hideLoading();
                    alert('Dosya yüklenirken hata oluştu: ' + error.message);
                }
            );
        }
    } catch (error) {
        console.error('Error reading file:', error);
        hideLoading();
        alert('Dosya okunamadı: ' + error.message);
    }
}

function onDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    if (dropZone) dropZone.classList.add('active');
}

function onDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    if (dropZone) dropZone.classList.remove('active');
}

function handleDrop(e) {
    if (dropZone) dropZone.classList.remove('active');

    const files = e.dataTransfer && e.dataTransfer.files;
    console.log('handleDrop - files:', files ? files.length : 0);
    if (files && files.length > 0) {
        const file = files[0];
        console.log('File dropped:', file.name, 'size:', file.size, 'path:', file.path);
        
        // In Electron, files have a path property
        if (file.path) {
            console.log('Using Electron file path:', file.path);
            loadFileFromPath(file.path);
        } else {
            // Browser fallback - use FileReader
            console.log('Using FileReader (browser mode)');
            loadFile(file);
        }
    } else {
        console.warn('No files in drop event');
    }
}

function onDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    console.log('onDrop triggered');
    handleDrop(e);
}

function onWindowResize() {
    const aspect = viewport.clientWidth / viewport.clientHeight;
    if (camera && camera.isPerspectiveCamera) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
    } else if (camera && camera.isOrthographicCamera) {
        updateOrthoCameraFrustum();
    }
    renderer.setSize(viewport.clientWidth, viewport.clientHeight);
}

function getSnapAxisFromTransformControls() {
    const axis = transformControls.axis;
    if (!axis) return null;
    const upper = axis.toUpperCase();
    if (upper === 'X' || upper === 'Y' || upper === 'Z') return upper.toLowerCase();
    // For multi-axis handles (XY, YZ, XZ, XYZ) we skip snapping to avoid jumps
    return null;
}

// ========================================
// Snap/Magnet System
// ========================================

function applySnapToSelected(moveAxis) {
    if (selectedObjects.length === 0 || !moveAxis) return;

    const movingObj = selectedObjects[0];
    const movingBox = new THREE.Box3().setFromObject(movingObj);

    // Get target meshes
    const targetMeshes = [];
    scene.traverse(child => {
        if (child.isMesh && !selectedObjects.includes(child)) {
            let isChildOfSelected = false;
            let p = child.parent;
            while (p) {
                if (selectedObjects.includes(p)) { isChildOfSelected = true; break; }
                p = p.parent;
            }
            if (!isChildOfSelected) targetMeshes.push(child);
        }
    });

    if (targetMeshes.length === 0) return;

    let bestSnap = null;
    let bestDist = Infinity;

    targetMeshes.forEach(mesh => {
        const targetBox = new THREE.Box3().setFromObject(mesh);

        if (moveAxis === 'x') {
            // My right face to their left face
            let dist = Math.abs(movingBox.max.x - targetBox.min.x);
            if (dist < snapDistance && dist < bestDist) {
                bestDist = dist;
                bestSnap = targetBox.min.x - movingBox.max.x;
            }
            // My left face to their right face
            dist = Math.abs(movingBox.min.x - targetBox.max.x);
            if (dist < snapDistance && dist < bestDist) {
                bestDist = dist;
                bestSnap = targetBox.max.x - movingBox.min.x;
            }
        }
        else if (moveAxis === 'y') {
            // My top to their bottom
            let dist = Math.abs(movingBox.max.y - targetBox.min.y);
            if (dist < snapDistance && dist < bestDist) {
                bestDist = dist;
                bestSnap = targetBox.min.y - movingBox.max.y;
            }
            // My bottom to their top
            dist = Math.abs(movingBox.min.y - targetBox.max.y);
            if (dist < snapDistance && dist < bestDist) {
                bestDist = dist;
                bestSnap = targetBox.max.y - movingBox.min.y;
            }
        }
        else if (moveAxis === 'z') {
            // My front to their back
            let dist = Math.abs(movingBox.max.z - targetBox.min.z);
            if (dist < snapDistance && dist < bestDist) {
                bestDist = dist;
                bestSnap = targetBox.min.z - movingBox.max.z;
            }
            // My back to their front
            dist = Math.abs(movingBox.min.z - targetBox.max.z);
            if (dist < snapDistance && dist < bestDist) {
                bestDist = dist;
                bestSnap = targetBox.max.z - movingBox.min.z;
            }
        }
    });

    // Apply snap with 0.001 precision
    if (bestSnap !== null && Math.abs(bestSnap) > 0.001) {
        if (moveAxis === 'x') movingObj.position.x += bestSnap;
        else if (moveAxis === 'y') movingObj.position.y += bestSnap;
        else if (moveAxis === 'z') movingObj.position.z += bestSnap;

        console.log(`🧲 YAPIŞTI [${moveAxis.toUpperCase()}] mesafe: ${bestSnap.toFixed(4)}`);
    }
}

// Get snap points optimized for surface-to-surface and corner-to-corner alignment
function getSnapPoints(box) {
    const points = [];
    const min = box.min;
    const max = box.max;
    const center = box.getCenter(new THREE.Vector3());

    // 8 corners (priority for corner-to-corner snapping)
    points.push({ point: new THREE.Vector3(min.x, min.y, min.z), type: 'corner' });
    points.push({ point: new THREE.Vector3(min.x, min.y, max.z), type: 'corner' });
    points.push({ point: new THREE.Vector3(min.x, max.y, min.z), type: 'corner' });
    points.push({ point: new THREE.Vector3(min.x, max.y, max.z), type: 'corner' });
    points.push({ point: new THREE.Vector3(max.x, min.y, min.z), type: 'corner' });
    points.push({ point: new THREE.Vector3(max.x, min.y, max.z), type: 'corner' });
    points.push({ point: new THREE.Vector3(max.x, max.y, min.z), type: 'corner' });
    points.push({ point: new THREE.Vector3(max.x, max.y, max.z), type: 'corner' });

    // 6 face centers (for surface-to-surface alignment)
    points.push({ point: new THREE.Vector3(center.x, center.y, min.z), type: 'face', normal: new THREE.Vector3(0, 0, -1) });
    points.push({ point: new THREE.Vector3(center.x, center.y, max.z), type: 'face', normal: new THREE.Vector3(0, 0, 1) });
    points.push({ point: new THREE.Vector3(min.x, center.y, center.z), type: 'face', normal: new THREE.Vector3(-1, 0, 0) });
    points.push({ point: new THREE.Vector3(max.x, center.y, center.z), type: 'face', normal: new THREE.Vector3(1, 0, 0) });
    points.push({ point: new THREE.Vector3(center.x, min.y, center.z), type: 'face', normal: new THREE.Vector3(0, -1, 0) });
    points.push({ point: new THREE.Vector3(center.x, max.y, center.z), type: 'face', normal: new THREE.Vector3(0, 1, 0) });

    return points;
}

// ========================================
// Scene Settings
// ========================================

function updateBackgroundColor() {
    scene.background = new THREE.Color(bgColorPicker.value);
    if (bgColorHex) bgColorHex.textContent = bgColorPicker.value;
    settings.backgroundColor = parseInt(bgColorPicker.value.substring(1), 16);
    saveSettings();
}

function updateGridColor() {
    gridHelper.material.color = new THREE.Color(gridColorPicker.value);
    if (gridColorHex) gridColorHex.textContent = gridColorPicker.value;
    settings.gridColor = parseInt(gridColorPicker.value.substring(1), 16);
    saveSettings();
}

function updateGridOpacity() {
    gridHelper.material.opacity = parseFloat(gridOpacitySlider.value) / 100;
    if (gridOpacityValue) gridOpacityValue.textContent = gridOpacitySlider.value + '%';
    settings.gridOpacity = parseFloat(gridOpacitySlider.value) / 100;
    saveSettings();
}

function updateLighting() {
    if (!ambientSlider) return;
    ambientLight.intensity = parseFloat(ambientSlider.value) / 100;
    mainLight.intensity = parseFloat(mainLightSlider.value) / 100;
    fillLight.intensity = parseFloat(fillLightSlider.value) / 100;
    backLight.intensity = parseFloat(backLightSlider.value) / 100;

    if (ambientValue) ambientValue.textContent = ambientSlider.value + '%';
    if (mainLightValue) mainLightValue.textContent = mainLightSlider.value + '%';
    if (fillLightValue) fillLightValue.textContent = fillLightSlider.value + '%';
    if (backLightValue) backLightValue.textContent = backLightSlider.value + '%';
    
    settings.ambientLight = parseFloat(ambientSlider.value) / 100;
    settings.mainLight = parseFloat(mainLightSlider.value) / 100;
    settings.fillLight = parseFloat(fillLightSlider.value) / 100;
    settings.backLight = parseFloat(backLightSlider.value) / 100;
    saveSettings();
}

function applyEnvironment() {
    const presets = {
        bright: { bg: 0x1a1a2e, a: 80, m: 150, f: 60, b: 80, mc: 0xffffff, fc: 0x8888ff },
        studio: { bg: 0x2a2a3a, a: 100, m: 180, f: 80, b: 100, mc: 0xffffff, fc: 0x6366f1 },
        outdoor: { bg: 0x87ceeb, a: 100, m: 200, f: 60, b: 80, mc: 0xfffde8, fc: 0x87ceeb },
        night: { bg: 0x0a0a15, a: 40, m: 80, f: 60, b: 40, mc: 0x4466ff, fc: 0x2233aa },
        warm: { bg: 0x2a2015, a: 80, m: 150, f: 70, b: 60, mc: 0xffcc88, fc: 0xff8844 },
        cold: { bg: 0x101520, a: 80, m: 150, f: 80, b: 70, mc: 0xccddff, fc: 0x4488ff }
    };
    const p = presets[environmentSelect.value] || presets.bright;
    scene.background = new THREE.Color(p.bg);
    ambientSlider.value = p.a;
    mainLightSlider.value = p.m;
    fillLightSlider.value = p.f;
    backLightSlider.value = p.b;
    mainLight.color.setHex(p.mc);
    fillLight.color.setHex(p.fc);
    if (bgColorPicker) {
        bgColorPicker.value = '#' + scene.background.getHexString();
        if (bgColorHex) bgColorHex.textContent = bgColorPicker.value;
    }
    updateLighting();
}

// ========================================
// File Loading
// ========================================

function createGLTFLoader() {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://unpkg.com/three@0.160.0/examples/jsm/libs/draco/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    return loader;
}

function loadGltfScene(gltf, fileName) {
    const model = gltf.scene;
    model.userData.fileName = fileName;
    model.userData.animations = gltf.animations;
    model.userData.isModel = true;

    // Scale and center
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = maxDim > 0 ? 4 / maxDim : 1;
    model.scale.setScalar(scale);

    const offsetX = loadedModels.length * 3;
    model.position.set(-center.x * scale + offsetX, -box.min.y * scale, -center.z * scale);

    saveOriginalTransform(model);

    model.traverse(child => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            saveOriginalTransform(child);
            
            // Fix materials - ensure proper rendering of white/light colors
            if (child.material) {
                const materials = Array.isArray(child.material) ? child.material : [child.material];
                materials.forEach(mat => {
                    // Ensure proper material properties
                    if (mat.metalness !== undefined) {
                        mat.metalness = 0;  // Not metallic
                    }
                    if (mat.roughness !== undefined) {
                        mat.roughness = 0.8;  // Slightly rough for better color visibility
                    }
                    
                    // For Standard/Physical materials, disable environment mapping
                    if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
                        mat.envMapIntensity = 0;  // Disable environment map to preserve colors
                    }
                    
                    // Ensure colors are preserved
                    if (mat.color) {
                        mat.color.needsUpdate = true;
                    }
                    
                    mat.needsUpdate = true;
                });
            }
        }
    });

    scene.add(model);
    loadedModels.push(model);

    rebuildMeshList();
    collectAnimations();
    updateUI();
    if (emptyState) emptyState.classList.add('hidden');

    if (loadedModels.length === 1) resetCamera();
    hideLoading();

    console.log('Model loaded:', fileName, '- Meshes:', allMeshes.length);
}

function loadFile(file) {
    console.log('loadFile called with:', file);
    if (!file) {
        console.warn('loadFile: file is null/undefined');
        return;
    }
    if (typeof file === 'string') {
        console.log('loadFile: file is string path');
        loadFileFromPath(file);
        return;
    }

    if (file.path && window.electronAPI?.isElectron) {
        console.log('loadFile: using Electron file path:', file.path);
        loadFileFromPath(file.path);
        return;
    }

    const ext = file.name.split('.').pop().toLowerCase();
    console.log('loadFile: extension is', ext);
    if (ext !== 'glb' && ext !== 'gltf') {
        alert('GLB veya GLTF dosyası seçin.');
        return;
    }

    console.log('Loading file via FileReader:', file.name);
    showLoading();

    const reader = new FileReader();
    reader.onload = (e) => {
        console.log('FileReader loaded, buffer size:', e.target.result.byteLength);
        loadModel(e.target.result, file.name);
    };
    reader.onerror = (err) => { 
        console.error('FileReader error:', err);
        alert('Dosya okunamadı.'); 
        hideLoading(); 
    };
    reader.readAsArrayBuffer(file);
}

function loadModel(buffer, fileName) {
    const loader = createGLTFLoader();

    loader.parse(buffer, '', (gltf) => {
        loadGltfScene(gltf, fileName);
    }, (err) => {
        console.error('Error loading model:', err);
        alert('Model yüklenemedi.');
        hideLoading();
    });
}

function saveOriginalTransform(obj) {
    obj.userData.originalPosition = obj.position.clone();
    obj.userData.originalRotation = obj.rotation.clone();
    obj.userData.originalScale = obj.scale.clone();
}

function clearModels() {
    clearSelection();
    loadedModels.forEach(m => scene.remove(m));
    userGroups.forEach(g => scene.remove(g));
    loadedModels = [];
    userGroups = [];
    allMeshes = [];
    if (mixer) { mixer.stopAllAction(); mixer = null; }
    animations = [];
    currentAction = null;
}

function clearScene() {
    clearModels();
    updateUI();
    emptyState.classList.remove('hidden');
    if (animationSelect) {
        animationSelect.innerHTML = '<option value="">Animasyon seçin...</option>';
        animationSelect.disabled = true;
    }
    if (playBtn) playBtn.disabled = true;
    if (pauseBtn) pauseBtn.disabled = true;
    if (stopBtn) stopBtn.disabled = true;
    if (speedSlider) speedSlider.disabled = true;
}

// Rebuild ALL meshes list - called after any structural change
function rebuildMeshList() {
    allMeshes = [];

    // From loaded models
    loadedModels.forEach(model => {
        model.traverse(child => {
            if (child.isMesh) allMeshes.push(child);
        });
    });

    // From user groups
    userGroups.forEach(group => {
        group.traverse(child => {
            if (child.isMesh) allMeshes.push(child);
        });
    });

    // Standalone meshes in scene (from ungrouped)
    scene.traverse(child => {
        if (child.isMesh && !allMeshes.includes(child)) {
            // Check if this mesh is a direct child of scene (standalone)
            if (child.parent === scene) {
                allMeshes.push(child);
            }
        }
    });

    console.log('Mesh list rebuilt:', allMeshes.length, 'meshes');
}

function collectAnimations() {
    animations = [];
    loadedModels.forEach(m => {
        if (m.userData.animations && m.userData.animations.length) {
            animations.push(...m.userData.animations);
        }
    });
    setupAnimations();
}

// ========================================
// Selection
// ========================================

function onCanvasClick(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);

    // Raycast against all meshes
    const hits = raycaster.intersectObjects(allMeshes, false);

    if (hits.length > 0) {
        const hitMesh = hits[0].object;

        // Find what to select: user group > loaded model > standalone mesh
        let selectTarget = hitMesh;

        // Check for user group first
        let p = hitMesh.parent;
        while (p && p !== scene) {
            if (p.userData && p.userData.isUserGroup) {
                selectTarget = p;
                break;
            }
            p = p.parent;
        }

        // If not in user group, check if part of a loaded model
        if (selectTarget === hitMesh) {
            for (const model of loadedModels) {
                let found = false;
                model.traverse(child => {
                    if (child === hitMesh) found = true;
                });
                if (found) {
                    selectTarget = model;
                    break;
                }
            }
        }

        console.log('Clicked:', selectTarget.name || selectTarget.uuid, '(type:', selectTarget.type, ')');

        if (e.shiftKey) {
            toggleSelection(selectTarget);
        } else {
            clearSelection();
            addToSelection(selectTarget);
        }
    } else if (!e.shiftKey) {
        clearSelection();
    }
}

function addToSelection(obj) {
    if (!obj || selectedObjects.includes(obj)) return;
    selectedObjects.push(obj);
    highlightObject(obj, true);
    updateSelectionUI();
    attachTransformControls();
}

function removeFromSelection(obj) {
    const i = selectedObjects.indexOf(obj);
    if (i > -1) {
        highlightObject(obj, false);
        selectedObjects.splice(i, 1);
        updateSelectionUI();
        attachTransformControls();
    }
}

function toggleSelection(obj) {
    if (selectedObjects.includes(obj)) removeFromSelection(obj);
    else addToSelection(obj);
}

function clearSelection() {
    selectedObjects.forEach(o => highlightObject(o, false));
    selectedObjects = [];
    transformControls.detach();
    updateSelectionUI();
}

function attachTransformControls() {
    if (selectedObjects.length >= 1) {
        transformControls.attach(selectedObjects[0]);
    } else {
        transformControls.detach();
    }
}

function highlightObject(obj, on) {
    obj.traverse(child => {
        if (child.isMesh) {
            if (on) {
                if (!child.userData.savedMaterial) child.userData.savedMaterial = child.material;
                const m = child.material.clone();
                if (m.emissive !== undefined) {
                    m.emissive = new THREE.Color(0x6366f1);
                    m.emissiveIntensity = 0.5;
                }
                child.material = m;
            } else if (child.userData.savedMaterial) {
                child.material = child.userData.savedMaterial;
            }
        }
    });
}

function updateSelectionUI() {
    const n = selectedObjects.length;

    if (selectedObjectNameEl) {
        if (n === 0) selectedObjectNameEl.textContent = '0 nesne';
        else if (n === 1) selectedObjectNameEl.textContent = selectedObjects[0].userData?.fileName || selectedObjects[0].name || '1 nesne';
        else selectedObjectNameEl.textContent = n + ' nesne';
    }

    if (groupSelectedBtn) groupSelectedBtn.disabled = n < 2;
    if (ungroupSelectedBtn) ungroupSelectedBtn.disabled = !selectedObjects.some(o => o.userData?.isUserGroup);
    if (resetSelectedBtn) resetSelectedBtn.disabled = n === 0;
    if (clearSelectionBtn) clearSelectionBtn.disabled = n === 0;

    updateModelsList();
}

// ========================================
// Grouping - FIXED
// ========================================

function groupSelected() {
    if (selectedObjects.length < 2) return;

    const group = new THREE.Group();
    group.name = 'Grup ' + (userGroups.length + 1);
    group.userData.isUserGroup = true;

    // Calculate center
    const center = new THREE.Vector3();
    selectedObjects.forEach(o => {
        const p = new THREE.Vector3();
        o.getWorldPosition(p);
        center.add(p);
    });
    center.divideScalar(selectedObjects.length);
    group.position.copy(center);

    saveOriginalTransform(group);
    scene.add(group);

    // Attach selected to group
    selectedObjects.forEach(o => group.attach(o));

    userGroups.push(group);

    clearSelection();
    addToSelection(group);
    rebuildMeshList();
    updateUI();

    console.log('Group created:', group.name, 'with children:', group.children.length);
}

function ungroupSelected() {
    const groups = selectedObjects.filter(o => o.userData?.isUserGroup);
    if (groups.length === 0) {
        console.log('No groups selected to ungroup');
        return;
    }

    console.log('Ungrouping', groups.length, 'group(s)');

    // First, clear selection
    clearSelection();

    groups.forEach(group => {
        console.log('Processing group:', group.name, 'children:', group.children.length);

        // Get children BEFORE modifying
        const childrenToMove = [...group.children];

        childrenToMove.forEach(child => {
            // Get world transform
            const worldPosition = new THREE.Vector3();
            const worldQuaternion = new THREE.Quaternion();
            const worldScale = new THREE.Vector3();

            child.getWorldPosition(worldPosition);
            child.getWorldQuaternion(worldQuaternion);
            child.getWorldScale(worldScale);

            console.log('Moving child to scene at position:', worldPosition);

            // Detach from group and add to scene
            group.remove(child);
            scene.add(child);

            // Apply world transform
            child.position.copy(worldPosition);
            child.quaternion.copy(worldQuaternion);
            child.scale.copy(worldScale);

            // Update original transform for reset
            saveOriginalTransform(child);
        });

        // Remove empty group
        scene.remove(group);
        const idx = userGroups.indexOf(group);
        if (idx > -1) userGroups.splice(idx, 1);

        console.log('Group removed');
    });

    // CRITICAL: Rebuild mesh list after ungroup
    rebuildMeshList();
    updateUI();

    console.log('After ungroup - total meshes:', allMeshes.length);
}

// ========================================
// Reset Transforms
// ========================================

function resetSelected() {
    console.log('Resetting', selectedObjects.length, 'selected');
    selectedObjects.forEach(obj => restoreOriginalTransform(obj));
}

function resetAllTransforms() {
    console.log('Resetting all');
    [...loadedModels, ...userGroups].forEach(obj => {
        restoreOriginalTransform(obj);
        obj.traverse(child => {
            if (child.isMesh) restoreOriginalTransform(child);
        });
    });
}

function restoreOriginalTransform(obj) {
    if (obj.userData?.originalPosition) obj.position.copy(obj.userData.originalPosition);
    if (obj.userData?.originalRotation) obj.rotation.copy(obj.userData.originalRotation);
    if (obj.userData?.originalScale) obj.scale.copy(obj.userData.originalScale);
}

// ========================================
// Settings Persistence
// ========================================

function loadSettings() {
    const saved = localStorage.getItem('glbtViewerSettings');
    if (saved) {
        try {
            settings = { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
        } catch (e) {
            console.warn('Failed to load settings:', e);
            settings = { ...DEFAULT_SETTINGS };
        }
    }
}

function saveSettings() {
    localStorage.setItem('glbtViewerSettings', JSON.stringify(settings));
}

function applySettings() {
    // Background color
    const bgColor = new THREE.Color(settings.backgroundColor);
    scene.background = bgColor;
    if (bgColorPicker) bgColorPicker.value = '#' + bgColor.getHexString();
    if (bgColorHex) bgColorHex.textContent = '#' + bgColor.getHexString();
    
    // Lighting
    if (ambientLight) ambientLight.intensity = settings.ambientLight;
    if (mainLight) mainLight.intensity = settings.mainLight;
    if (fillLight) fillLight.intensity = settings.fillLight;
    if (backLight) backLight.intensity = settings.backLight;
    
    // UI sliders
    if (ambientSlider) ambientSlider.value = settings.ambientLight * 100;
    if (ambientValue) ambientValue.textContent = (settings.ambientLight * 100).toFixed(0) + '%';
    if (mainLightSlider) mainLightSlider.value = settings.mainLight * 100;
    if (mainLightValue) mainLightValue.textContent = (settings.mainLight * 100).toFixed(0) + '%';
    if (fillLightSlider) fillLightSlider.value = settings.fillLight * 100;
    if (fillLightValue) fillLightValue.textContent = (settings.fillLight * 100).toFixed(0) + '%';
    if (backLightSlider) backLightSlider.value = settings.backLight * 100;
    if (backLightValue) backLightValue.textContent = (settings.backLight * 100).toFixed(0) + '%';
    
    // Grid
    if (gridToggle) gridToggle.checked = settings.gridVisible;
    if (gridHelper) gridHelper.visible = settings.gridVisible;
    
    const gridCol = new THREE.Color(settings.gridColor);
    if (gridColorPicker) gridColorPicker.value = '#' + gridCol.getHexString();
    if (gridColorHex) gridColorHex.textContent = '#' + gridCol.getHexString();
    
    if (gridOpacitySlider) gridOpacitySlider.value = settings.gridOpacity * 100;
    if (gridOpacityValue) gridOpacityValue.textContent = (settings.gridOpacity * 100).toFixed(0) + '%';
    if (gridHelper) gridHelper.material.opacity = settings.gridOpacity;
    
    // Snap
    snapEnabled = settings.snapEnabled;
    snapDistance = settings.snapDistance;
    moveStep = settings.moveStep;
    
    if (snapToggle) snapToggle.checked = snapEnabled;
    if (snapDistanceSlider) snapDistanceSlider.value = snapDistance;
    const snapDistanceValueEl = document.getElementById('snap-distance-value');
    if (snapDistanceValueEl) snapDistanceValueEl.textContent = snapDistance.toFixed(1);
    
    const moveStepSlider = document.getElementById('move-step-slider');
    if (moveStepSlider) moveStepSlider.value = moveStep;
    const moveStepValueEl = document.getElementById('move-step-value');
    if (moveStepValueEl) moveStepValueEl.textContent = moveStep.toFixed(3);
    
    // Wireframe
    wireframeEnabled = settings.wireframeEnabled;
    const wireframeToggle = document.getElementById('wireframe-toggle');
    if (wireframeToggle) wireframeToggle.checked = wireframeEnabled;
    updateWireframeMode();
}

function updateWireframeMode() {
    allMeshes.forEach(mesh => {
        if (mesh.material) {
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            materials.forEach(mat => {
                mat.wireframe = wireframeEnabled;
                mat.needsUpdate = true;
            });
        }
    });
}

function toggleWireframe() {
    wireframeEnabled = !wireframeEnabled;
    settings.wireframeEnabled = wireframeEnabled;
    saveSettings();
    updateWireframeMode();
    const wireframeToggle = document.getElementById('wireframe-toggle');
    if (wireframeToggle) {
        wireframeToggle.checked = wireframeEnabled;
    }
}

function resetAllSettings() {
    if (confirm('Tüm ayarları varsayılan değerlere sıfırla?')) {
        settings = { ...DEFAULT_SETTINGS };
        saveSettings();
        applySettings();
        console.log('All settings reset to defaults');
    }
}

function resetLightingSettings() {
    if (confirm('Işık ayarlarını sıfırla?')) {
        settings.ambientLight = DEFAULT_SETTINGS.ambientLight;
        settings.mainLight = DEFAULT_SETTINGS.mainLight;
        settings.fillLight = DEFAULT_SETTINGS.fillLight;
        settings.backLight = DEFAULT_SETTINGS.backLight;
        saveSettings();
        applySettings();
        console.log('Lighting settings reset');
    }
}

function resetGridSettings() {
    if (confirm('Işaret takımı ayarlarını sıfırla?')) {
        settings.gridColor = DEFAULT_SETTINGS.gridColor;
        settings.gridOpacity = DEFAULT_SETTINGS.gridOpacity;
        settings.gridVisible = DEFAULT_SETTINGS.gridVisible;
        saveSettings();
        applySettings();
        console.log('Grid settings reset');
    }
}

function resetBackgroundSettings() {
    if (confirm('Arka plan ayarlarını sıfırla?')) {
        settings.backgroundColor = DEFAULT_SETTINGS.backgroundColor;
        saveSettings();
        applySettings();
        console.log('Background settings reset');
    }
}

// ========================================
// Animation
// ========================================

function setupAnimations() {
    if (mixer) { mixer.stopAllAction(); mixer = null; }
    currentAction = null;

    if (animationSelect) animationSelect.innerHTML = '<option value="">Animasyon seçin...</option>';

    if (animations.length === 0) {
        if (animationSelect) animationSelect.disabled = true;
        if (playBtn) playBtn.disabled = true;
        if (pauseBtn) pauseBtn.disabled = true;
        if (stopBtn) stopBtn.disabled = true;
        if (speedSlider) speedSlider.disabled = true;
        if (animationScrubber) {
            animationScrubber.disabled = true;
            animationScrubber.value = 0;
            animationScrubber.max = 1;
        }
        return;
    }

    const m = loadedModels.find(x => x.userData.animations?.length);
    if (m) mixer = new THREE.AnimationMixer(m);

    animations.forEach((c, i) => {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = c.name || ('Animasyon ' + (i + 1));
        animationSelect.appendChild(opt);
    });

    if (animationSelect) animationSelect.disabled = false;
    if (playBtn) playBtn.disabled = false;
    if (pauseBtn) pauseBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = false;
    if (speedSlider) speedSlider.disabled = false;
    if (animationScrubber) {
        animationScrubber.disabled = false;
        animationScrubber.value = 0;
        animationScrubber.max = 1;
    }
}

function onAnimationChange() {
    const i = parseInt(animationSelect.value);
    if (isNaN(i) || !animations[i]) return;
    if (currentAction) currentAction.stop();
    currentAction = mixer.clipAction(animations[i]);
    currentAction.reset().play();
    currentAction.timeScale = parseFloat(speedSlider.value);
    if (animationScrubber) {
        animationScrubber.max = currentAction.getClip().duration;
        animationScrubber.value = 0;
    }
}

function playAnimation() {
    if (currentAction) { currentAction.paused = false; currentAction.play(); }
    else if (animations.length && animationSelect.value === '') { animationSelect.value = '0'; onAnimationChange(); }
}

function pauseAnimation() { if (currentAction) currentAction.paused = true; }

function stopAnimation() {
    if (currentAction) { currentAction.stop(); currentAction.reset(); }
    if (animationProgress) animationProgress.style.width = '0%';
    if (animationTime) animationTime.textContent = '0:00 / 0:00';
    if (animationScrubber) animationScrubber.value = 0;
}

function onSpeedChange() {
    if (speedValue) speedValue.textContent = parseFloat(speedSlider.value).toFixed(1) + 'x';
    if (currentAction) currentAction.timeScale = parseFloat(speedSlider.value);
}

function onAnimationScrub() {
    if (!currentAction || !mixer || !animationScrubber) return;
    const clip = currentAction.getClip();
    const t = Math.min(Math.max(parseFloat(animationScrubber.value), 0), clip.duration);
    currentAction.time = t;
    mixer.update(0);
    updateAnimationProgress();
}

function updateAnimationProgress() {
    if (!currentAction || !mixer) return;
    const clip = currentAction.getClip();
    const t = currentAction.time % clip.duration;
    if (animationProgress) animationProgress.style.width = (t / clip.duration * 100) + '%';
    const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    if (animationTime) animationTime.textContent = fmt(t) + ' / ' + fmt(clip.duration);
    if (animationScrubber && !animationScrubber.disabled) {
        animationScrubber.max = clip.duration;
        animationScrubber.value = t;
    }
}

// ========================================
// Transform Mode
// ========================================

function setTransformMode(mode) {
    transformControls.setMode(mode);
    if (modeTranslate) modeTranslate.classList.toggle('active', mode === 'translate');
    if (modeRotate) modeRotate.classList.toggle('active', mode === 'rotate');
    if (modeScale) modeScale.classList.toggle('active', mode === 'scale');
}

// ========================================
// Camera
// ========================================

function resetCamera() {
    setActiveCamera('perspective');
    camera.position.set(5, 3, 5);
    controls.target.set(0, 0, 0);
    controls.update();
}

function updateOrthoCameraFrustum() {
    if (!orthoCamera) return;
    const aspect = viewport.clientWidth / viewport.clientHeight;
    const frustumSize = orthoCamera.userData?.frustumSize || 10;
    orthoCamera.left = -frustumSize * aspect / 2;
    orthoCamera.right = frustumSize * aspect / 2;
    orthoCamera.top = frustumSize / 2;
    orthoCamera.bottom = -frustumSize / 2;
    orthoCamera.updateProjectionMatrix();
}

function setActiveCamera(mode) {
    if (mode === 'orthographic' && orthoCamera) {
        camera = orthoCamera;
    } else if (perspectiveCamera) {
        camera = perspectiveCamera;
    }
    if (controls) {
        controls.object = camera;
    }
    if (transformControls) {
        transformControls.camera = camera;
    }
    onWindowResize();
}

// Camera view presets
function setCameraView(view) {
    const distance = 8;
    const target = new THREE.Vector3(0, 0, 0);
    
    // If we have models, center on them
    let maxDim = 4;
    let orthoSize = 6;
    if (loadedModels.length > 0) {
        const box = new THREE.Box3();
        loadedModels.forEach(m => box.expandByObject(m));
        box.getCenter(target);
        const size = new THREE.Vector3();
        box.getSize(size);
        maxDim = Math.max(size.x, size.y, size.z, 4);
        orthoSize = Math.max(size.x, size.z, 4) * 1.2;
    }
    
    switch(view) {
        case 'front':
            setActiveCamera('perspective');
            camera.up.set(0, 1, 0);
            camera.position.set(target.x, target.y, target.z + distance);
            break;
        case 'back':
            setActiveCamera('perspective');
            camera.up.set(0, 1, 0);
            camera.position.set(target.x, target.y, target.z - distance);
            break;
        case 'left':
            setActiveCamera('perspective');
            camera.up.set(0, 1, 0);
            camera.position.set(target.x - distance, target.y, target.z);
            break;
        case 'right':
            setActiveCamera('perspective');
            camera.up.set(0, 1, 0);
            camera.position.set(target.x + distance, target.y, target.z);
            break;
        case 'top':
            setActiveCamera('orthographic');
            orthoCamera.userData.frustumSize = orthoSize;
            updateOrthoCameraFrustum();
            camera.up.set(0, 0, -1);
            camera.position.set(target.x, target.y + Math.max(maxDim * 2, 6), target.z);
            break;
        case 'bottom':
            setActiveCamera('orthographic');
            orthoCamera.userData.frustumSize = orthoSize;
            updateOrthoCameraFrustum();
            camera.up.set(0, 0, 1);
            camera.position.set(target.x, target.y - Math.max(maxDim * 2, 6), target.z);
            break;
        case 'perspective':
        default:
            setActiveCamera('perspective');
            camera.up.set(0, 1, 0);
            camera.position.set(target.x + distance * 0.7, target.y + distance * 0.5, target.z + distance * 0.7);
            break;
    }
    
    controls.target.copy(target);
    controls.update();
    console.log('Camera view:', view);
}

// Export scene as PNG
function exportAsImage(width, height, format = 'png') {
    const exportWidth = width || renderer.domElement.width;
    const exportHeight = height || renderer.domElement.height;
    const isPNG = format.toLowerCase() === 'png';
    
    // Create a temporary camera with the correct aspect ratio for export
    const exportCamera = camera.clone();
    if (exportCamera.isPerspectiveCamera) {
        exportCamera.aspect = exportWidth / exportHeight;
        exportCamera.updateProjectionMatrix();
    } else if (exportCamera.isOrthographicCamera) {
        const aspect = exportWidth / exportHeight;
        const frustumSize = camera.userData?.frustumSize || 10;
        exportCamera.left = -frustumSize * aspect / 2;
        exportCamera.right = frustumSize * aspect / 2;
        exportCamera.top = frustumSize / 2;
        exportCamera.bottom = -frustumSize / 2;
        exportCamera.updateProjectionMatrix();
    }
    
    // Create a temporary renderer with the desired size
    const tempRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    tempRenderer.setSize(exportWidth, exportHeight);
    tempRenderer.setPixelRatio(1);
    tempRenderer.outputColorSpace = THREE.SRGBColorSpace;
    tempRenderer.toneMapping = THREE.NoToneMapping;
    tempRenderer.toneMappingExposure = 1.0;
    tempRenderer.shadowMap.enabled = true;
    tempRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Save original background
    const originalBackground = scene.background;
    
    // Set background based on format
    if (isPNG) {
        // PNG: transparent background
        scene.background = null;
        tempRenderer.setClearColor(0x000000, 0);
    } else {
        // JPG: use scene background color
        const bgColor = new THREE.Color(settings.backgroundColor);
        tempRenderer.setClearColor(bgColor, 1);
    }
    
    // Render with the temporary camera
    tempRenderer.render(scene, exportCamera);
    
    // Restore original background
    scene.background = originalBackground;
    
    // Get data URL and download
    const mimeType = isPNG ? 'image/png' : 'image/jpeg';
    const dataURL = tempRenderer.domElement.toDataURL(mimeType, 0.95);
    
    const link = document.createElement('a');
    const ext = isPNG ? 'png' : 'jpg';
    link.download = `glbt-export-${exportWidth}x${exportHeight}.${ext}`;
    link.href = dataURL;
    link.click();
    
    // Cleanup
    tempRenderer.dispose();
    
    console.log(`Exported ${ext.toUpperCase()}: ${exportWidth}x${exportHeight}`);
}

function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
}

// ========================================
// Keyboard
// ========================================

function onKeyDown(e) {
    // Ctrl+A - select all
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        clearSelection();
        allMeshes.forEach(m => addToSelection(m));
        return;
    }

    // Arrow keys for movement
    if (selectedObjects.length > 0) {
        const obj = selectedObjects[0];
        let moveAxis = null;

        switch (e.key) {
            case 'ArrowUp':
                e.preventDefault();
                if (e.shiftKey) { obj.position.y += moveStep; moveAxis = 'y'; }
                else { obj.position.z -= moveStep; moveAxis = 'z'; }
                break;
            case 'ArrowDown':
                e.preventDefault();
                if (e.shiftKey) { obj.position.y -= moveStep; moveAxis = 'y'; }
                else { obj.position.z += moveStep; moveAxis = 'z'; }
                break;
            case 'ArrowLeft':
                e.preventDefault();
                obj.position.x -= moveStep;
                moveAxis = 'x';
                break;
            case 'ArrowRight':
                e.preventDefault();
                obj.position.x += moveStep;
                moveAxis = 'x';
                break;
        }

        if (moveAxis) {
            // Apply snap ONLY on the axis being moved
            if (snapEnabled) applySnapToSelected(moveAxis);
            return;
        }
    }

    switch (e.key.toLowerCase()) {
        case 'g': setTransformMode('translate'); break;
        case 'r': setTransformMode('rotate'); break;
        case 's': if (!e.ctrlKey && !e.metaKey) setTransformMode('scale'); break;
        case 'escape': clearSelection(); break;
        case ' ':
            e.preventDefault();
            if (currentAction) { currentAction.paused ? playAnimation() : pauseAnimation(); }
            break;
        case 'delete': case 'backspace':
            selectedObjects.forEach(o => {
                if (loadedModels.includes(o)) { scene.remove(o); loadedModels.splice(loadedModels.indexOf(o), 1); }
                else if (userGroups.includes(o)) { scene.remove(o); userGroups.splice(userGroups.indexOf(o), 1); }
                else { scene.remove(o); }
            });
            clearSelection();
            rebuildMeshList();
            collectAnimations();
            updateUI();
            if (loadedModels.length === 0 && userGroups.length === 0) emptyState.classList.remove('hidden');
            break;
    }
}

// ========================================
// UI
// ========================================

function updateUI() {
    if (modelCountEl) modelCountEl.textContent = loadedModels.length;
    if (meshCountEl) meshCountEl.textContent = allMeshes.length;
    if (animationCountEl) animationCountEl.textContent = animations.length;
    updateModelsList();
}

function updateModelsList() {
    if (!modelsList) return;

    modelsList.innerHTML = '';
    const items = [...loadedModels, ...userGroups];

    if (items.length === 0) {
        modelsList.innerHTML = '<li class="parts-empty">Model yüklenmedi</li>';
        return;
    }

    items.forEach((item, i) => {
        const li = document.createElement('li');
        const isGroup = item.userData?.isUserGroup;
        li.textContent = isGroup ? ('📁 ' + item.name) : (item.userData?.fileName || ('Model ' + (i + 1)));
        if (selectedObjects.includes(item)) li.classList.add('active');
        li.addEventListener('click', (e) => {
            if (e.shiftKey) toggleSelection(item);
            else { clearSelection(); addToSelection(item); }
        });
        modelsList.appendChild(li);
    });
}

function showLoading() { if (loadingScreen) loadingScreen.classList.remove('hidden'); }
function hideLoading() { if (loadingScreen) loadingScreen.classList.add('hidden'); }

// ========================================
// Animation Loop
// ========================================

let frameCount = 0, lastTime = performance.now();

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    if (mixer) { mixer.update(clock.getDelta()); updateAnimationProgress(); }
    renderer.render(scene, camera);

    frameCount++;
    const now = performance.now();
    if (now - lastTime >= 1000) {
        if (fpsCounter) fpsCounter.textContent = frameCount + ' FPS';
        frameCount = 0;
        lastTime = now;
    }
}

// ========================================
// Start
// ========================================

init();
