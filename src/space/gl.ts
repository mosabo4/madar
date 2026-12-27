/** The few WebGL steps the scene needs, and nothing more. */
export type GL = WebGL2RenderingContext;

export class Program {
  readonly it: WebGLProgram;
  private at = new Map<string, WebGLUniformLocation | null>();
  constructor(
    private gl: GL,
    vertex: string,
    fragment: string,
  ) {
    const p = gl.createProgram();
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${text}`);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "program");
    this.it = p;
  }
  use() {
    this.gl.useProgram(this.it);
    return this;
  }
  private u(name: string) {
    if (!this.at.has(name)) this.at.set(name, this.gl.getUniformLocation(this.it, name));
    return this.at.get(name)!;
  }
  num(name: string, v: number) {
    this.gl.uniform1f(this.u(name), v);
    return this;
  }
  int(name: string, v: number) {
    this.gl.uniform1i(this.u(name), v);
    return this;
  }
  vec(name: string, ...v: number[]) {
    const at = this.u(name);
    if (v.length === 2) this.gl.uniform2f(at, v[0]!, v[1]!);
    else if (v.length === 3) this.gl.uniform3f(at, v[0]!, v[1]!, v[2]!);
    else this.gl.uniform4f(at, v[0]!, v[1]!, v[2]!, v[3]!);
    return this;
  }
  mat(name: string, m: Float32Array) {
    this.gl.uniformMatrix4fv(this.u(name), false, m);
    return this;
  }
}

/** Numbers for the graphics card: `parts` says how many of them belong to each attribute. */
export class Mesh {
  readonly vao: WebGLVertexArrayObject;
  private buffer: WebGLBuffer;
  private room = 0;
  readonly stride: number;
  constructor(
    private gl: GL,
    parts: number[],
    private each: 0 | 1 = 0,
  ) {
    this.stride = parts.reduce((a, b) => a + b, 0);
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    let from = 0;
    parts.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, this.stride * 4, from * 4);
      gl.vertexAttribDivisor(i, this.each);
      from += n;
    });
    gl.bindVertexArray(null);
  }
  fill(data: Float32Array, count = data.length, still = false) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (count > this.room || still) {
      gl.bufferData(gl.ARRAY_BUFFER, still ? data.subarray(0, count) : data, still ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
      this.room = still ? count : data.length;
    } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count);
  }
  bind() {
    this.gl.bindVertexArray(this.vao);
    return this;
  }
  drop() {
    this.gl.deleteBuffer(this.buffer);
    this.gl.deleteVertexArray(this.vao);
  }
}

export interface Target {
  frame: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}
export function target(gl: GL, w: number, h: number, deep: boolean): Target {
  const tex = gl.createTexture(),
    frame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (deep) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ] as const)
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { frame, tex, w, h };
}
export function dropTarget(gl: GL, t: Target) {
  gl.deleteFramebuffer(t.frame);
  gl.deleteTexture(t.tex);
}

export type V3 = readonly [number, number, number];
export type M4 = Float32Array;
/** Column by column, as the graphics card reads it. */
export function lens(fov: number, ratio: number, near: number, far: number, shiftX = 0, shiftY = 0): M4 {
  const f = 1 / Math.tan(fov / 2),
    d = near - far;
  return new Float32Array([f / ratio, 0, 0, 0, 0, f, 0, 0, shiftX, shiftY, (far + near) / d, -1, 0, 0, (2 * far * near) / d, 0]);
}
/** A camera that looks at `at` from the angles `yaw` and `pitch`. */
export function orbit(at: V3, yaw: number, pitch: number, dist: number): { view: M4; eye: V3 } {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const z: V3 = [sy * cp, sp, cy * cp],
    x: V3 = [cy, 0, -sy],
    y: V3 = [-sy * sp, cp, -cy * sp];
  const eye: V3 = [at[0] + z[0] * dist, at[1] + z[1] * dist, at[2] + z[2] * dist];
  const dot = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  return { view: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1]), eye };
}
export function times(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!;
  return o;
}
