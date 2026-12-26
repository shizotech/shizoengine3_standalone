//@settings dtype=float32 format=rgba

//@rgb value=(1.0,0.0,0.0)
uniform vec3 hue_color;

// Primary input sampler, named 'input' per the shader guide.
uniform sampler2D input;

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

vec3 rgb2hsv(vec3 c) {
    // The usual rgb2hsv (Sam Hocevar): K and the arms of q were mixed up, value and saturation came out wrong and
    // every picture was recoloured, also with the controls at neutral (#436)
    vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    float e = 1.0e-10;
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

void mainImage(out vec4 fragColor, vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec4 color = texture(input, uv);

    // Hue of the RGB uniform = rotation amount (red=0, green=1/3)
    vec3 uniform_hsv = rgb2hsv(hue_color);
    float rotation = uniform_hsv.x;

    // Convert pixel RGB -> HSV, rotate hue with wrap, convert back
    vec3 hsv = rgb2hsv(color.rgb);
    hsv.x = fract(hsv.x + rotation);

    vec3 output = hsv2rgb(hsv);

    fragColor = vec4(output, color.a);
}
