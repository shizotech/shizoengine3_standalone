"""A scan of the venue from the pictures of a phone (the Stage of VibeVJ): pictures -> Gaussian splats.

Runs in the Python server of VibeVJ (engine/python/python_server.shio) in its own environment: asset.json next to src/
asks for pycolmap, which py_env.shio installs with uv the first time. engine/stage/stage_scan.shio calls it.

  status(tools_dir)                 what is there: pycolmap, the trainer (Brush) and where it is
  install_trainer(tools_dir)        downloads Brush (one program file, about 45 MB) into tools_dir, checks its SHA-256
  build(job_dir, options)           the pictures in <job_dir>/images -> a .ply at options["result"]

build():
  1. Poses: COLMAP (pycolmap, on the CPU) finds the same spots in the pictures and from them where the camera was for
     each picture, and a sparse cloud of points (structure from motion).
  2. Frame: the result of 1. has no up, no size and no origin. Up is taken from the pictures (a phone is held upright:
     the average "down" of the pictures is down), then from the floor (the plane under the lowest points); the size
     from the height of the camera above that floor (options["camera_height"], 1.5 m: a phone held in front of the
     chest); the origin is the middle of the points on the floor, the longest side of the room along x. So the scan
     comes in metres, z up, its floor at 0. It is an estimate: the Stage has Floor (three clicks) and Scale to it.
  3. Splats: Brush (https://github.com/ArthurBrussee/brush, Apache-2.0; WebGPU, so any graphics card of the last
     years on Windows, macOS and Linux) trains the Gaussian splats on the undistorted pictures. Colours without
     spherical harmonics (--sh-degree 0): VibeVJ draws a splat with one colour from every side.
     Without a trainer (not installed, no graphics card it can use) the result is the sparse cloud of 1. as points.

Progress goes to the host as events "scan" {job, phase, done, total, text}. <job_dir>/cancel (a file the host writes)
stops the build: the watcher thread cancels COLMAP and ends the trainer.

Brush: the options of its command line changed between versions (--total-steps in 0.3, --total-train-iters later), so
the options this script passes are the ones its --help lists. Its progress bar is not drawn into a pipe: the progress
of the training is read from the .ply files it exports every tenth of the steps (the last one is the result, so a
training that was stopped still leaves a scan).

Test: _testing/stage_scan.shio (the poses and the frame on rendered pictures of a room, a stand-in trainer).
"""

import hashlib
import json
import math
import os
import platform
import shutil
import subprocess
import sys
import threading
import time
import urllib.request

import numpy as np
import pycolmap

try:
    import shz
except ImportError:  # run by hand, outside the Python server
    shz = None

BRUSH_VERSION = "v0.3.0"
BRUSH_URL = "https://github.com/ArthurBrussee/brush/releases/download/" + BRUSH_VERSION + "/"
# (system, machine) -> [archive, SHA-256 of the archive, the program in it]
BRUSH_BUILDS = {
    ("windows", "x86_64"): ["brush-app-x86_64-pc-windows-msvc.zip",
                            "b68e3e9cf052d51bf3ee30776fa5a364de7f2ba13b58443128ff797bb7bcfcd6", "brush_app.exe"],
    ("darwin", "arm64"): ["brush-app-aarch64-apple-darwin.tar.xz",
                          "65b2631398c839be3c1d4d7160fe2326389dec87830aac0710985e6690a1048c", "brush_app"],
    ("linux", "x86_64"): ["brush-app-x86_64-unknown-linux-gnu.tar.xz",
                          "4f0f9a8785d1951c62df26aae247c02c5bba32b00f40b06df4e1c9b867399e20", "brush_app"],
}
BRUSH_SIZE = "about 45 MB"
IMAGE_EXTS = (".jpg", ".jpeg", ".png")
MIN_IMAGES = 8


class Cancelled(Exception):
    pass


class ScanError(Exception):
    """An error with a text for the user (no traceback needed)."""


def _emit(job, phase, done=0, total=0, text=""):
    if shz is not None:
        shz.emit("scan", {"job": job, "phase": phase, "done": done, "total": total, "text": text})


def _platform_key():
    system = platform.system().lower()
    machine = platform.machine().lower()
    if machine in ("amd64", "x86_64", "x64"):
        machine = "x86_64"
    elif machine in ("arm64", "aarch64"):
        machine = "arm64"
    return (system, machine)


def _brush_dir(tools_dir):
    return os.path.join(tools_dir, "brush-" + BRUSH_VERSION)


def _find_file(folder, name):
    for root, _dirs, files in os.walk(folder):
        if name in files:
            return os.path.join(root, name)
    return ""


def _brush_path(tools_dir):
    build = BRUSH_BUILDS.get(_platform_key())
    if not build or not tools_dir:
        return ""
    folder = _brush_dir(tools_dir)
    # (the marker is written after the archive was checked and unpacked)
    if not os.path.isfile(os.path.join(folder, "installed.json")):
        return ""
    return _find_file(folder, build[2])


def status(tools_dir=""):
    """What the build of a scan has on this computer."""
    key = _platform_key()
    return {
        "pycolmap": pycolmap.__version__,
        "cuda": bool(getattr(pycolmap, "has_cuda", False)),
        "platform": key[0] + " " + key[1],
        "trainer_available": key in BRUSH_BUILDS,
        "trainer": _brush_path(tools_dir),
        "trainer_version": BRUSH_VERSION,
        "trainer_size": BRUSH_SIZE,
    }


def install_trainer(tools_dir):
    """Downloads Brush into tools_dir (once), checks the SHA-256 of the archive, unpacks it.
    Returns {ok, trainer (its path), installed (it was downloaded now), error}."""
    try:
        return _install_trainer(tools_dir)
    except ScanError as e:
        return {"ok": False, "trainer": "", "error": str(e)}


def _install_trainer(tools_dir):
    have = _brush_path(tools_dir)
    if have:
        return {"ok": True, "trainer": have, "installed": False}
    build = BRUSH_BUILDS.get(_platform_key())
    if not build:
        raise ScanError("There is no Brush for this computer (%s %s)." % _platform_key())
    archive_name, sha256, exe = build
    folder = _brush_dir(tools_dir)
    os.makedirs(tools_dir, exist_ok=True)
    tmp = folder + ".part"
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    archive = os.path.join(tmp, archive_name)
    digest = hashlib.sha256()
    try:
        req = urllib.request.Request(BRUSH_URL + archive_name, headers={"User-Agent": "VibeVJ"})
        with urllib.request.urlopen(req, timeout=60) as resp, open(archive, "wb") as out:
            total = int(resp.headers.get("Content-Length") or 0)
            done = 0
            last = 0.0
            while True:
                block = resp.read(1 << 18)
                if not block:
                    break
                out.write(block)
                digest.update(block)
                done += len(block)
                if time.monotonic() - last > 0.3:
                    last = time.monotonic()
                    _emit("", "download", done, total, "Downloading Brush")
        if digest.hexdigest() != sha256:
            raise ScanError("The download of Brush is not the file that was expected (its checksum differs). Nothing was installed.")
        _emit("", "download", 1, 1, "Unpacking Brush")
        shutil.unpack_archive(archive, tmp)
        os.remove(archive)
        path = _find_file(tmp, exe)
        if not path:
            raise ScanError("The archive of Brush has no " + exe + ".")
        os.chmod(path, 0o755)
        shutil.rmtree(folder, ignore_errors=True)
        os.replace(tmp, folder)
    except ScanError:
        shutil.rmtree(tmp, ignore_errors=True)
        raise
    except Exception as e:
        shutil.rmtree(tmp, ignore_errors=True)
        raise ScanError("Brush could not be downloaded (%s). It needs the internet once: github.com." % e)
    with open(os.path.join(folder, "installed.json"), "w") as f:
        json.dump({"version": BRUSH_VERSION, "archive": archive_name, "sha256": sha256}, f)
    return {"ok": True, "trainer": _brush_path(tools_dir), "installed": True}


# ---- the frame: up, floor, size, origin ---------------------------------------------------------------------------

def _rotation_between(a, b):
    """The rotation matrix that turns the unit vector a onto the unit vector b."""
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    if c < -0.999999:
        # opposite: half a turn around any axis at a right angle to a
        axis = np.cross(a, [1.0, 0.0, 0.0])
        if np.linalg.norm(axis) < 1e-6:
            axis = np.cross(a, [0.0, 1.0, 0.0])
        axis /= np.linalg.norm(axis)
        return 2.0 * np.outer(axis, axis) - np.eye(3)
    k = np.array([[0.0, -v[2], v[1]], [v[2], 0.0, -v[0]], [-v[1], v[0], 0.0]])
    return np.eye(3) + k + k @ k / (1.0 + c)


def _fit_floor(points, up, rng):
    """The plane under the points whose normal is near up: (normal towards up, a point on it, inliers) or None.

    RANSAC over the lowest third of the points (along up): what a room has most of down there is its floor."""
    h = points @ up
    low = points[h <= np.percentile(h, 35.0)]
    if len(low) < 30:
        return None
    span = float(np.percentile(h, 95.0) - np.percentile(h, 5.0))
    tol = max(span * 0.01, 1e-9)
    best = None
    for _ in range(300):
        tri = low[rng.choice(len(low), 3, replace=False)]
        n = np.cross(tri[1] - tri[0], tri[2] - tri[0])
        ln = np.linalg.norm(n)
        if ln < 1e-12:
            continue
        n /= ln
        if np.dot(n, up) < 0.0:
            n = -n
        if np.dot(n, up) < 0.82:  # more than 35 degrees off: a wall, the side of a box
            continue
        d = (low - tri[0]) @ n
        inl = np.abs(d) < tol
        # (points far under a plane speak against it: the floor is the lowest thing there is)
        score = int(inl.sum()) - 3 * int((d < -3.0 * tol).sum())
        if best is None or score > best[0]:
            best = (score, n, tri[0], inl)
    if best is None or int(best[3].sum()) < 20:
        return None
    # least squares on the inliers
    pts = low[best[3]]
    c = pts.mean(axis=0)
    _u, _s, vt = np.linalg.svd(pts - c)
    n = vt[2]
    if np.dot(n, up) < 0.0:
        n = -n
    return n, c, int(best[3].sum())


def estimate_frame(centers, downs, points, camera_height=1.5, seed=7):
    """The frame of a scan from its cameras and points: a 3 x 4 matrix (scale * rotation, translation) into metres,
    z up, the floor at 0, plus what it is based on.

    centers: n x 3 camera positions, downs: n x 3 the direction "down in the picture" of each camera in the world,
    points: m x 3 the sparse points."""
    rng = np.random.default_rng(seed)
    notes = {"floor": False, "scale": False}
    up = -downs.mean(axis=0)
    if np.linalg.norm(up) < 0.2:
        # the pictures point every way (the phone was turned a lot): the direction the cameras spread least in
        _u, _s, vt = np.linalg.svd(centers - centers.mean(axis=0))
        up = vt[2]
        if np.dot(up, -downs.mean(axis=0)) < 0.0:
            up = -up
    up = up / np.linalg.norm(up)
    floor_point = None
    if len(points) >= 60:
        fit = _fit_floor(points, up, rng)
        if fit is not None:
            up, floor_point, _n = fit
            notes["floor"] = True
    if floor_point is None:
        base = points if len(points) else centers
        h = base @ up
        floor_point = up * float(np.percentile(h, 2.0))
    rot = _rotation_between(up, np.array([0.0, 0.0, 1.0]))
    cam_h = (centers - floor_point) @ up
    med = float(np.median(cam_h))
    scale = 1.0
    if med > 1e-9 and camera_height > 0.0:
        scale = camera_height / med
        notes["scale"] = True
    # the turn around the vertical and the origin: the rectangle of the smallest area around the points seen from
    # above (a room: its walls), its long side along x, its middle at the origin. (Not the main axis of the points:
    # which wall has the most points depends on where the camera looked.)
    base = points if len(points) >= 10 else centers
    flat = (rot @ (base - floor_point).T).T[:, :2]
    best = None
    for step in range(180):
        a = math.radians(step * 0.5)
        ca, sa = math.cos(a), math.sin(a)
        x = flat[:, 0] * ca + flat[:, 1] * sa
        y = -flat[:, 0] * sa + flat[:, 1] * ca
        x0, x1 = np.percentile(x, [2.0, 98.0])
        y0, y1 = np.percentile(y, [2.0, 98.0])
        area = (x1 - x0) * (y1 - y0)
        if best is None or area < best[0]:
            best = (area, a, x0, x1, y0, y1)
    _area, a, x0, x1, y0, y1 = best
    if (y1 - y0) > (x1 - x0):
        # a quarter turn more: (x, y) -> (y, -x)
        a += math.pi / 2.0
        x0, x1, y0, y1 = y0, y1, -x1, -x0
    ca, sa = math.cos(a), math.sin(a)
    yaw = np.array([[ca, sa, 0.0], [-sa, ca, 0.0], [0.0, 0.0, 1.0]])
    mid = np.array([(x0 + x1) / 2.0, (y0 + y1) / 2.0, 0.0])
    r = yaw @ rot
    t = -scale * (r @ floor_point) - scale * mid
    m = np.zeros((3, 4))
    m[:, :3] = scale * r
    m[:, 3] = t
    notes["camera_height"] = med * scale
    return m, notes


# ---- COLMAP -------------------------------------------------------------------------------------------------------

class _Watch:
    """Watches <job_dir>/cancel and reports the progress of the phase that runs, on a thread.

    (Not from the database of COLMAP: a second connection that reads it while COLMAP writes ends COLMAP with
    "SQLite error: locking protocol", an abort of the whole process.)"""

    def __init__(self, job, job_dir):
        self.job = job
        self.cancel_file = os.path.join(job_dir, "cancel")
        self.token = pycolmap.CancellationToken()
        self.cancelled = False
        self.child = None
        self.poll = None  # a function () -> (phase, done, total, text) or None
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._run, name="scan-watch", daemon=True)
        self._thread.start()

    def _run(self):
        while not self._stop.wait(0.25):
            if not self.cancelled and os.path.exists(self.cancel_file):
                self.cancelled = True
                try:
                    self.token.cancel()
                except Exception:
                    pass
                child = self.child
                if child is not None and child.poll() is None:
                    try:
                        child.terminate()
                    except Exception:
                        pass
            fn = self.poll
            if fn is not None:
                try:
                    p = fn()
                    if p:
                        _emit(self.job, *p)
                except Exception:
                    pass

    def check(self):
        if self.cancelled or os.path.exists(self.cancel_file):
            self.cancelled = True
            raise Cancelled()

    def close(self):
        self._stop.set()
        child = self.child
        if child is not None and child.poll() is None:
            try:
                child.kill()
            except Exception:
                pass


def _poses(job, images_dir, work, order, watch, max_image_size):
    """COLMAP on the pictures: the biggest reconstruction, how many pictures there are and how many it placed."""
    names = sorted(n for n in os.listdir(images_dir) if n.lower().endswith(IMAGE_EXTS))
    n = len(names)
    if n < MIN_IMAGES:
        raise ScanError("A scan needs at least %d pictures (there are %d)." % (MIN_IMAGES, n))
    db = os.path.join(work, "colmap.db")
    for stale in (db, db + "-wal", db + "-shm"):
        if os.path.exists(stale):
            os.remove(stale)

    started = time.monotonic()

    def elapsed(phase, text):
        secs = int(time.monotonic() - started)
        return (phase, 0, 0, text + (" (%d:%02d)" % (secs // 60, secs % 60) if secs >= 5 else ""))

    watch.poll = lambda: elapsed("features", "Looking at the %d pictures" % n)
    reader = pycolmap.ImageReaderOptions()
    reader.camera_model = "SIMPLE_RADIAL"
    extraction = pycolmap.FeatureExtractionOptions()
    extraction.max_image_size = int(max_image_size)
    pycolmap.extract_features(db, images_dir, camera_mode=pycolmap.CameraMode.SINGLE, reader_options=reader,
                              extraction_options=extraction, cancellation_token=watch.token)
    watch.check()

    # A video: each picture with the ones next to it. Photos in any order (or few pictures): each with every other
    # (up to 150: more would be compared for hours, and photos taken on a walk are in order too)
    sequence = n > 150 or (order != "unordered" and n > 40)
    watch.poll = lambda: elapsed("matching", "Comparing the pictures")
    if sequence:
        pairing = pycolmap.SequentialPairingOptions()
        pairing.overlap = 12
        pairing.quadratic_overlap = True
        pycolmap.match_sequential(db, pairing_options=pairing, cancellation_token=watch.token)
    else:
        pycolmap.match_exhaustive(db, cancellation_token=watch.token)
    watch.check()

    placed = [0]

    def next_image():
        placed[0] += 1

    watch.poll = lambda: ("mapping", min(n, placed[0] + 2), n, "Finding where the camera was")
    sparse = os.path.join(work, "sparse")
    shutil.rmtree(sparse, ignore_errors=True)
    os.makedirs(sparse)
    maps = pycolmap.incremental_mapping(db, images_dir, sparse, next_image_callback=next_image,
                                        cancellation_token=watch.token)
    watch.poll = None
    watch.check()
    if not maps:
        raise ScanError("The pictures do not fit together: nothing was found that several of them show. "
                        "Film slowly, with light, and keep things with detail in the picture (not only white walls).")
    rec = max(maps.values(), key=lambda r: r.num_reg_images())
    return rec, n


def _cameras_of(rec):
    centers = []
    downs = []
    for image in rec.images.values():
        if not image.has_pose:
            continue
        rot = np.asarray(image.cam_from_world().rotation.matrix())
        centers.append(np.asarray(image.projection_center()))
        downs.append(rot[1, :])  # the y axis of the camera (down in the picture) in the world
    return np.array(centers), np.array(downs)


def _write_points_ply(rec, path):
    """The sparse points as a point cloud .ply (x, y, z, red, green, blue), which the Stage shows as round splats."""
    pts = list(rec.points3D.values())
    with open(path, "wb") as f:
        f.write(("ply\nformat binary_little_endian 1.0\nelement vertex %d\nproperty float x\nproperty float y\n"
                 "property float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n"
                 % len(pts)).encode("ascii"))
        rec_t = np.dtype([("p", "<f4", 3), ("c", "u1", 3)])
        data = np.zeros(len(pts), dtype=rec_t)
        for i, p in enumerate(pts):
            data["p"][i] = p.xyz
            data["c"][i] = p.color
        f.write(data.tobytes())
    return len(pts)


# ---- the trainer --------------------------------------------------------------------------------------------------

def _brush_command(brush, dataset, out_dir, steps, max_splats, max_resolution):
    """The command line of Brush, with the options its --help lists (they differ between its versions)."""
    try:
        text = subprocess.run([brush, "--help"], capture_output=True, text=True, timeout=30, errors="replace").stdout
    except Exception as e:
        raise ScanError("Brush does not start (%s)." % e)
    every = max(1, steps // 10)
    cmd = [brush, dataset]

    def add(names, value):
        for name in names:
            if name in text:
                cmd.extend([name, str(value)])
                return True
        return False

    if not add(["--total-steps", "--total-train-iters"], steps):
        raise ScanError("This Brush has no option for the number of steps (--total-steps): another version than "
                        + BRUSH_VERSION + "?")
    add(["--export-every"], every)
    add(["--export-path"], out_dir)
    add(["--export-name"], "scan_{iter}.ply")
    add(["--sh-degree"], 0)
    add(["--max-splats"], max_splats)
    add(["--max-resolution"], max_resolution)
    add(["--eval-every"], steps)
    return cmd, every


def _newest_ply(folder):
    best = ""
    best_t = -1.0
    if not os.path.isdir(folder):
        return ""
    for name in os.listdir(folder):
        if name.lower().endswith(".ply"):
            p = os.path.join(folder, name)
            t = os.path.getmtime(p)
            if t > best_t and os.path.getsize(p) > 0:
                best, best_t = p, t
    return best


def _tail(path, n=1500):
    try:
        with open(path, "rb") as f:
            f.seek(0, os.SEEK_END)
            size = f.tell()
            f.seek(max(0, size - n))
            return f.read().decode("utf-8", "replace").strip()
    except Exception:
        return ""


def _die_with_parent():
    """Linux: the trainer gets SIGKILL when this process ends (also when it is killed). Elsewhere the host stops a
    build before it ends (stage_scan_stop_all)."""
    try:
        import ctypes
        import signal
        ctypes.CDLL("libc.so.6", use_errno=True).prctl(1, signal.SIGKILL)  # PR_SET_PDEATHSIG
    except Exception:
        pass


def _train(job, cmd, every, steps, out_dir, log_path, watch):
    """Runs the trainer; the progress from the .ply files it exports. Returns the newest .ply ("" when there is none)
    and its exit code."""
    os.makedirs(out_dir, exist_ok=True)
    seen = set()
    started = time.monotonic()

    def poll():
        done = 0
        for name in os.listdir(out_dir):
            if name.lower().endswith(".ply"):
                seen.add(name)
        if every > 0:
            done = min(steps, len(seen) * every)
        mins = int((time.monotonic() - started) / 60.0)
        return ("training", done, steps, "Training the splats" + (" (%d min)" % mins if mins else ""))

    with open(log_path, "wb") as log:
        flags = 0
        if os.name == "nt":
            flags = 0x08000000  # CREATE_NO_WINDOW
        try:
            child = subprocess.Popen(cmd, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                                     creationflags=flags,
                                     preexec_fn=_die_with_parent if sys.platform.startswith("linux") else None)
        except OSError as e:
            raise ScanError("The trainer does not start (%s)." % e)
        watch.child = child
        watch.poll = poll
        try:
            while child.poll() is None:
                time.sleep(0.2)
                # the exports before the newest one are not needed (each is the whole scan)
                plys = sorted((os.path.getmtime(os.path.join(out_dir, f)), f) for f in os.listdir(out_dir)
                              if f.lower().endswith(".ply"))
                for _t, old in plys[:-1]:
                    try:
                        os.remove(os.path.join(out_dir, old))
                    except OSError:
                        pass
        finally:
            watch.poll = None
            watch.child = None
            if child.poll() is None:
                child.kill()
    code = child.returncode
    return _newest_ply(out_dir), code


def build(job_dir, options=None):
    """The pictures of <job_dir>/images as a scan at options["result"] (a .ply). Returns
    {ok, result, kind ("splats" / "points"), images, placed, points, floor, scaled, camera_height, warning}."""
    opts = options or {}
    job = str(opts.get("job", ""))
    job_dir = os.path.abspath(job_dir)
    images_dir = os.path.join(job_dir, "images")
    work = os.path.join(job_dir, "work")
    result = os.path.abspath(opts.get("result") or os.path.join(job_dir, "scan.ply"))
    steps = int(opts.get("steps", 7000))
    max_splats = int(opts.get("max_splats", 1000000))
    max_resolution = int(opts.get("max_resolution", 1600))
    order = str(opts.get("order", "sequence"))
    camera_height = float(opts.get("camera_height", 1.5))
    trainer = opts.get("trainer")  # a command (a list) with {dataset}, {out}, {steps}; None: Brush
    brush = str(opts.get("brush") or "")

    if not os.path.isdir(images_dir):
        raise ScanError("There are no pictures (" + images_dir + ").")
    os.makedirs(work, exist_ok=True)
    out = {"ok": True, "result": result, "kind": "points", "warning": ""}
    watch = _Watch(job, job_dir)
    try:
        rec, n = _poses(job, images_dir, work, order, watch, max_resolution)
        placed = rec.num_reg_images()
        out["images"] = n
        out["placed"] = placed
        out["points"] = rec.num_points3D()
        if placed < max(MIN_IMAGES, n // 5):
            raise ScanError("Only %d of %d pictures fit together, too few for a scan. Film slowly and steadily, "
                            "with light, and so that each picture shows much of what the one before showed." % (placed, n))
        if placed < n * 0.7:
            out["warning"] = "%d of %d pictures were used (the others did not fit to them)." % (placed, n)

        _emit(job, "frame", 0, 0, "Finding the floor")
        centers, downs = _cameras_of(rec)
        pts = np.array([p.xyz for p in rec.points3D.values()]) if rec.num_points3D() else np.zeros((0, 3))
        frame, notes = estimate_frame(centers, downs, pts, camera_height)
        rec.transform(pycolmap.Sim3d(frame))
        out["floor"] = bool(notes["floor"])
        out["scaled"] = bool(notes["scale"])
        out["camera_height"] = float(notes.get("camera_height", 0.0))
        model = os.path.join(work, "model")
        shutil.rmtree(model, ignore_errors=True)
        os.makedirs(model)
        rec.write(model)
        watch.check()

        os.makedirs(os.path.dirname(result), exist_ok=True)
        cmd = None
        every = 0
        if trainer:
            dataset = os.path.join(work, "dataset")
            every = max(1, steps // 10)
        elif brush and os.path.isfile(brush):
            dataset = os.path.join(work, "dataset")
        else:
            dataset = ""
            if not out["warning"]:
                out["warning"] = "The trainer of the splats (Brush) is not installed: the scan is the cloud of points only."
        ply = ""
        if dataset:
            _emit(job, "undistort", 0, 0, "Preparing the pictures")
            shutil.rmtree(dataset, ignore_errors=True)
            und = pycolmap.UndistortCameraOptions()
            und.max_image_size = max_resolution
            pycolmap.undistort_images(dataset, model, images_dir, output_type="COLMAP", undistort_options=und,
                                      cancellation_token=watch.token)
            watch.check()
            train_out = os.path.join(work, "export")
            shutil.rmtree(train_out, ignore_errors=True)
            if trainer:
                cmd = [str(part).replace("{dataset}", dataset).replace("{out}", train_out).replace("{steps}", str(steps))
                       for part in trainer]
            else:
                cmd, every = _brush_command(brush, dataset, train_out, steps, max_splats, max_resolution)
            log_path = os.path.join(job_dir, "train.log")
            ply, code = _train(job, cmd, every, steps, train_out, log_path, watch)
            watch.check()
            if not ply:
                tail = _tail(log_path)
                out["warning"] = ("The training of the splats failed (exit code %s): the scan is the cloud of points only. "
                                  "A graphics card with Vulkan, Metal or DirectX 12 is needed.\n%s" % (code, tail)).strip()
            elif code != 0:
                out["warning"] = "The training ended early (exit code %s): the scan is its last state." % code
        if ply:
            if os.path.exists(result):
                os.remove(result)
            shutil.move(ply, result)
            out["kind"] = "splats"
        else:
            _write_points_ply(rec, result)
        _emit(job, "done", 1, 1, "")
        # the work files (database, undistorted pictures) are not needed again; the pictures stay
        if not opts.get("keep_work"):
            shutil.rmtree(work, ignore_errors=True)
        return out
    except Cancelled:
        return {"ok": False, "cancelled": True, "error": "Stopped."}
    except ScanError as e:
        if watch.cancelled:
            return {"ok": False, "cancelled": True, "error": "Stopped."}
        return {"ok": False, "error": str(e)}
    except Exception as e:
        if watch.cancelled:
            return {"ok": False, "cancelled": True, "error": "Stopped."}
        raise
    finally:
        watch.close()
