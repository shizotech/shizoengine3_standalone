
#include "util/shared.glsl"

uniform sampler2D A;
uniform sampler2D C;

//@rgb value=(1,0,0)
uniform vec3 color1;

//@rgb value=(0,1,0)
uniform vec3 color2;

//@rgb value=(0,0,0)
uniform vec3 background_color;

vec3 hsv2rgb( in vec3 c )
{
    vec3 rgb = clamp( abs(mod(c.x*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0, 0.0, 1.0 );

	rgb = rgb*rgb*(3.0-2.0*rgb); // cubic smoothing	

	return c.z * mix( vec3(1.0), rgb, c.y);
}

vec3 mixN(vec3 a, vec3 b, float k)
{
    return sqrt(mix(a*a, b*b, clamp(k,0.,1.)));
}

vec4 V(vec2 p)
{
    return pixel(C, p);
}

void mainImage( out vec4 col, in vec2 pos )
{
	R = iResolution.xy; time = iTime;
    //pos = R*0.5 + pos*0.1;
    ivec2 p = ivec2(pos);
    
    vec4 data = texel(A, pos);
    particle P = getParticle(data, pos);
    
    //border render
    vec3 Nb = bN(P.X);
    float bord = smoothstep(2.*border_h,border_h*0.5,border(pos));
    
    vec4 rho = V(pos);
    vec3 dx = vec3(-2., 0., 2.);
    vec4 grad = -0.5*vec4(V(pos + dx.zy).zw - V(pos + dx.xy).zw,
                         V(pos + dx.yz).zw - V(pos + dx.yx).zw);
    vec2 N = pow(length(grad.xz),0.2)*normalize(grad.xz+1e-5);
    float specular = pow(max(dot(N, Dir(1.4)), 0.), 3.5);
    float specularb = G(0.4*(Nb.zz - border_h))*pow(max(dot(Nb.xy, Dir(1.4)), 0.), 3.);
    
    // Ink coverage. A trace of fluid stays background: with pow(..., 0.1) from 0 on it was nearly opaque everywhere, which
    // the old white background hid and a dark one shows as a tint over the whole picture
    float a = pow(smoothstep(fluid_rho*0.1, fluid_rho*2., rho.z),0.3);
    float b = exp(-1.7*smoothstep(fluid_rho*1., fluid_rho*7.5, rho.z));
    vec3 col0 = color1;
    vec3 col1 = color2;
	vec3 fcol = mixN(col0, col1, tanh(3.*(rho.w - 0.7))*0.5 + 0.5);
    // Output to screen
    // The background: tanh() below maps it back to the colour picked (it was a fixed white, vec4(3.), #436)
    col = vec4(atanh(clamp(background_color, 0.0, 0.995)), 1.0);
    col.xyz = mixN(col.xyz, fcol.xyz*(1.5*b + specular*5.), a);
    col.xyz = mixN(col.xyz, 0.*vec3(0.5,0.5,1.), bord);
    col.xyz = tanh(col.xyz);
	col.a = 1.0;
}
