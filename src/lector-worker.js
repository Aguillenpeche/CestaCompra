import { recognize } from './recognition.js';

// El cálculo de las cajas y del texto no debe bloquear el formulario ni sus botones.
self.onmessage = async (event) => {
  try {
    const lines = await recognize(event.data, (text, value) => self.postMessage({ text, value }));
    self.postMessage({ lines });
  } catch (error) {
    self.postMessage({ error: error.message || 'Error de lectura' });
  }
};
