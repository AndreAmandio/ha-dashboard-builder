import { Routes } from '@angular/router';
import { Home } from './home';
import { Editor } from './editor/editor';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Home },
  { path: 'editor/:id', component: Editor },
  { path: '**', redirectTo: '' },
];
