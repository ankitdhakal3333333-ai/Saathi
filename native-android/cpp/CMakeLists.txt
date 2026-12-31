cmake_minimum_required(VERSION 3.18.1)
project("saathi_cv")

add_library(saathi_cv SHARED saathi_cv.cpp)
target_compile_options(saathi_cv PRIVATE -O3 -ffast-math)

find_library(log-lib log)
find_library(jnigraphics-lib jnigraphics)
target_link_libraries(saathi_cv ${log-lib} ${jnigraphics-lib})
