
//@pushbutton displayname="No Alpha"
uniform int no_alpha;

//Set by the Clipview: 1 - Set master, so 0, what projects from before it have, is full brightness
uniform float DIM;

void mainImage( out vec4 fragColor, in vec2 p )
{
    p /= iResolution.xy;

    fragColor = texture(iChannel0, p);
	fragColor.rgb *= 1.0 - DIM;
	
	if(no_alpha == 1)
		fragColor.a = 1.0;
}
