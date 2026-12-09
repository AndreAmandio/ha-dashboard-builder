import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <header class="app-header"><span class="logo" aria-hidden="true">✨</span><h1>HA Dashboard Builder</h1></header>
    <router-outlet />`,
})
export class App {}
