---
name: clima
description: Consulta el clima actual de una ciudad (por defecto Madrid, España) con wttr.in. Úsala cuando el usuario pida la temperatura, el clima o el tiempo, o escriba /clima.
---

# Clima

Obtiene el clima actual de una ciudad usando `wttr.in` (sin API key).

## Argumentos

Ciudad opcional. Si no se indica, usar `Madrid`.

## Pasos

1. Ejecutar con Bash (reemplazar espacios por `+` en la ciudad):

   ```bash
   curl -s "wttr.in/<ciudad>?format=%l:+%t+(sensación+%f)+%C+|+humedad+%h+|+viento+%w&lang=es"
   ```

2. Si falla o devuelve vacío, usar WebSearch: "temperatura actual <ciudad>".
3. Responder en una línea, en español. Ejemplo: `Madrid: +10°C, soleado, humedad 45%, viento 8 km/h`.

## Notas

- Solo lectura: no modifica archivos del proyecto.
- Para consultas periódicas, combinar con `/loop` (intervalo mínimo 1 min).
