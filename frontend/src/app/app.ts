import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './layout/header';

/**
 * Shell de la aplicación: cabecera fija + la ruta activa. Toda la
 * composición vive fuera de las features para que estas sean
 * intercambiables.
 */
@Component({
  imports: [RouterOutlet, Header],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}
