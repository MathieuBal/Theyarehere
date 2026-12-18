"""Validation des shaders réels sur EGL/GLES3 si Mesa est disponible.
Ne remplace pas un test de WebGL/Safari : vérifie compilation, atlas et instancing.
"""
import ctypes as C
import ctypes.util
import pathlib
import re
import sys
import os
os.environ.setdefault("EGL_PLATFORM", "surfaceless")
try:
    egl=C.CDLL(ctypes.util.find_library("EGL") or "libEGL.so.1")
    gl=C.CDLL(ctypes.util.find_library("GLESv2") or "libGLESv2.so.2")
except OSError as exc:
    print("EGL/GLES3 indisponible:",exc);sys.exit(77)
I=C.c_int;U=C.c_uint;P=C.c_void_p;F=C.c_float;B=C.c_ubyte
def bind(lib,name,result,*args):
    f=getattr(lib,name);f.restype=result;f.argtypes=list(args);return f
display=bind(egl,"eglGetDisplay",P,P)(None)
major=I();minor=I()
if not display or not bind(egl,"eglInitialize",U,P,C.POINTER(I),C.POINTER(I))(display,C.byref(major),C.byref(minor)):
    print("Pas de contexte EGL headless");sys.exit(77)
assert bind(egl,"eglBindAPI",U,U)(0x30A0)
attrib=(I*13)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
config=P();num=I()
assert bind(egl,"eglChooseConfig",U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(display,attrib,C.byref(config),1,C.byref(num)) and num.value
surface=bind(egl,"eglCreatePbufferSurface",P,P,P,C.POINTER(I))(display,config,(I*5)(0x3057,128,0x3056,128,0x3038))
context=bind(egl,"eglCreateContext",P,P,P,P,C.POINTER(I))(display,config,None,(I*3)(0x3098,3,0x3038))
assert surface and context and bind(egl,"eglMakeCurrent",U,P,P,P,P)(display,surface,surface,context)
def api(name,result,*args):return bind(gl,"gl"+name,result,*args)
source=(pathlib.Path(__file__).parent.parent/"gpu.js").read_text()
def shader(name,kind):
    text=re.search(r"const "+name+r"=\x60(.*?)\x60;",source,re.S).group(1).encode()
    sid=api("CreateShader",U,U)(kind)
    ptr=C.c_char_p(text);api("ShaderSource",None,U,I,C.POINTER(C.c_char_p),C.POINTER(I))(sid,1,C.byref(ptr),None)
    api("CompileShader",None,U)(sid);ok=I()
    api("GetShaderiv",None,U,U,C.POINTER(I))(sid,0x8B81,C.byref(ok))
    log=C.create_string_buffer(8192);api("GetShaderInfoLog",None,U,I,C.POINTER(I),P)(sid,8192,None,log)
    assert ok.value,log.value.decode()
    return sid
vs=shader("vertex",0x8B31);fs=shader("fragment",0x8B30)
p=api("CreateProgram",U)();api("AttachShader",None,U,U)(p,vs);api("AttachShader",None,U,U)(p,fs)
api("LinkProgram",None,U)(p);ok=I();api("GetProgramiv",None,U,U,C.POINTER(I))(p,0x8B82,C.byref(ok))
log=C.create_string_buffer(8192);api("GetProgramInfoLog",None,U,I,C.POINTER(I),P)(p,8192,None,log);assert ok.value,log.value.decode()
api("UseProgram",None,U)(p)
loc=api("GetUniformLocation",I,U,C.c_char_p)
api("Uniform4f",None,I,F,F,F,F)(loc(p,b"viewport"),1,0,0,0)
api("Uniform2f",None,I,F,F)(loc(p,b"resolution"),128,128)
api("Uniform1f",None,I,F)(loc(p,b"alpha"),1)
api("Uniform1f",None,I,F)(loc(p,b"time"),0)
api("Uniform1i",None,I,I)(loc(p,b"atlas"),0)
# Two different atlas rows, second uses the impact variant.
texture=U();api("GenTextures",None,I,C.POINTER(U))(1,C.byref(texture));api("BindTexture",None,U,U)(0x0DE1,texture)
for key in (0x2801,0x2800):api("TexParameteri",None,U,U,I)(0x0DE1,key,0x2600)
atlas=(B*(320*440*4))()
for y in range(440):
    for x in range(320):
        i=(y*320+x)*4;atlas[i]=y//40*20;atlas[i+1]=x//40*30;atlas[i+2]=120;atlas[i+3]=255
api("TexImage2D",None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x1908,320,440,0,0x1908,0x1401,atlas)
vao=U();api("GenVertexArrays",None,I,C.POINTER(U))(1,C.byref(vao));api("BindVertexArray",None,U)(vao)
buf=U();api("GenBuffers",None,I,C.POINTER(U))(1,C.byref(buf));api("BindBuffer",None,U,U)(0x8892,buf)
data=(F*24)(32,32,32,32,5,0,0,0,1,0,0,0,96,96,96,96,5,0,0,0,10,1,0,1)
api("BufferData",None,U,C.c_ssize_t,P,U)(0x8892,C.sizeof(data),data,0x88E8)
for i in range(3):
    api("EnableVertexAttribArray",None,U)(i)
    api("VertexAttribPointer",None,U,I,U,B,I,P)(i,4,0x1406,0,48,P(i*16))
    api("VertexAttribDivisor",None,U,U)(i,1)
api("Viewport",None,I,I,I,I)(0,0,128,128)
api("ClearColor",None,F,F,F,F)(0,0,0,0);api("Clear",None,U)(0x4000)
api("DrawArraysInstanced",None,U,I,I,I)(0x0005,0,4,2)
assert api("GetError",U)()==0
read=api("ReadPixels",None,I,I,I,I,U,U,P)
def pixel(x,y):
    px=(B*4)();read(x,127-y,1,1,0x1908,0x1401,px);return tuple(px)
assert pixel(32,32)==(20,0,120,255),pixel(32,32)
assert pixel(96,96)==(200,120,120,255),pixel(96,96)
assert pixel(64,64)==(0,0,0,0),pixel(64,64)
print("GLES 3 : compilation, atlas, orientation, instancing et 2 pixels vérifiés.")
